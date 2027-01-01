import { ERROR_CODES } from '../../constants.js';
import { AppError } from '../../http/errors.js';
import { getToday } from '../users/service.js';
import { CoachLog, CoachProposal } from './model.js';
import { PROMPT_VERSION } from './prompt.js';
import { TOOLS } from './tools.js';

const PROPOSAL_LIFETIME_MS = 24 * 60 * 60 * 1000;
const MAX_PENDING = 5;
const MAX_AUTOMATIC_PER_DAY = 15;

const notFound = (what) => new AppError(404, ERROR_CODES.NOT_FOUND, `${what} not found.`);
const conflict = (message) => new AppError(409, ERROR_CODES.CONFLICT, message);

const pendingFilter = (userId) => ({
  userId,
  status: 'pending',
  expiresAt: { $gt: new Date() },
});

export async function writeLog(userId, entry) {
  const { today } = await getToday(userId);
  return CoachLog.create({
    userId,
    localDate: today,
    promptVersion: PROMPT_VERSION,
    ...entry,
  });
}

// Shows messages meant for people. Anything unexpected stays inside the server.
function explain(error) {
  if (error instanceof AppError) return error.message;
  throw error;
}

function parse(name, text) {
  const tool = Object.hasOwn(TOOLS, name) ? TOOLS[name] : null;
  if (!tool) return { problem: 'There is no such tool.' };
  let raw;
  try {
    raw = JSON.parse(text || '{}');
  } catch {
    return { tool, problem: 'The input was not valid JSON.' };
  }
  const { success, data, error } = tool.input.safeParse(raw);
  if (success) return { tool, input: data };
  const fields = error.issues.map(
    ({ path, message }) => `${path.join('.') || 'input'}: ${message}`,
  );
  return {
    tool,
    problem: `The input was not valid. ${fields.join(' ')}`.slice(0, 400),
  };
}

async function mayRunAlone(userId, tool, input, settings) {
  if (tool.level !== 'bounded' || !settings[tool.setting]) return false;
  if (await tool.needsApproval?.(userId, input)) return false;
  const { today } = await getToday(userId);
  const filter = {
    userId,
    localDate: today,
    level: 'bounded',
    decision: 'ran',
    status: 'done',
  };
  return (await CoachLog.countDocuments(filter)) < MAX_AUTOMATIC_PER_DAY;
}

/**
 * Decides what happens with a tool request from the model, which may be wrong or hostile.
 * Returns { status: 'done' | 'waiting for approval' | 'refused', summary, result, note, why } for
 * the model, and { logId, endsTurn } for the server.
 */
export async function handleToolCall(userId, { name, arguments: text, settings, model }) {
  const { tool, input, problem } = parse(name, text);
  const entry = {
    tool: String(name).slice(0, 60),
    level: tool?.level ?? null,
    input: input ?? null,
    reason: input?.reason ?? '',
    model,
  };
  const refuse = async (why) => {
    await writeLog(userId, {
      ...entry,
      decision: 'refused',
      status: 'failed',
      result: { why },
    });
    return { status: 'refused', why };
  };
  if (problem) return refuse(problem);

  let summary;
  try {
    summary = tool.describe ? await tool.describe(userId, input) : '';
  } catch (error) {
    return refuse(explain(error));
  }

  if (tool.level === 'read' || (await mayRunAlone(userId, tool, input, settings))) {
    try {
      const result = await tool.run(userId, input);
      const { _id: logId } = await writeLog(userId, {
        ...entry,
        summary,
        decision: 'ran',
        status: 'done',
        // What was read is not copied. What was changed is, so that it can be undone.
        result: tool.level === 'read' ? null : result,
      });
      return {
        status: 'done',
        summary,
        result,
        // What was only read needs no mention.
        ...(tool.level !== 'read' && { logId }),
        endsTurn: tool.endsTurn ?? false,
      };
    } catch (error) {
      return refuse(explain(error));
    }
  }

  const pending = pendingFilter(userId);
  if (!(await CoachProposal.exists({ ...pending, tool: entry.tool, summary }))) {
    if ((await CoachProposal.countDocuments(pending)) >= MAX_PENDING) {
      return refuse('Too many suggestions are already waiting for an answer.');
    }
    await CoachProposal.create({
      userId,
      tool: entry.tool,
      input,
      summary,
      reason: input.reason,
      expiresAt: new Date(Date.now() + PROPOSAL_LIFETIME_MS),
    });
  }
  await writeLog(userId, {
    ...entry,
    summary,
    decision: 'proposed',
    status: 'waiting',
  });
  const note = 'This is NOT done yet. The user has to press yes on a card first.';
  return { status: 'waiting for approval', summary, note };
}

export async function listProposals(userId) {
  const found = await CoachProposal.find(pendingFilter(userId)).sort({
    _id: 1,
  });
  return found.map(({ id, summary, reason, expiresAt }) => ({
    id,
    summary,
    reason,
    expiresAt: expiresAt.toISOString(),
  }));
}

// Each proposal can be answered once, and only while it is still valid.
async function claim(userId, proposalId, status) {
  const proposal = /^[0-9a-f]{24}$/.test(proposalId)
    ? await CoachProposal.findOne({ _id: proposalId, userId })
    : null;
  if (!proposal) throw notFound('Suggestion');
  const filter = { ...pendingFilter(userId), _id: proposalId };
  const claimed = await CoachProposal.findOneAndUpdate(
    filter,
    { status },
    { returnDocument: 'after' },
  );
  if (!claimed) throw conflict('This suggestion was already answered or has expired.');
  return claimed;
}

const entryOf = ({ tool, input, summary, reason }) => ({
  tool,
  level: TOOLS[tool].level,
  input,
  summary,
  reason,
});

export async function approveProposal(userId, proposalId) {
  const proposal = await claim(userId, proposalId, 'approved');
  const { tool: name, input, summary } = proposal;
  const entry = entryOf(proposal);
  try {
    // The user agreed to exactly this sentence, so it must still be true.
    if ((await TOOLS[name].describe(userId, input)) !== summary) {
      throw conflict('Something changed since this was suggested. Ask the Coach again.');
    }
    const result = await TOOLS[name].run(userId, input);
    await writeLog(userId, {
      ...entry,
      decision: 'approved',
      status: 'done',
      result,
    });
  } catch (error) {
    await CoachProposal.updateOne({ _id: proposal._id }, { status: 'failed' });
    await writeLog(userId, { ...entry, decision: 'approved', status: 'failed' });
    throw error;
  }
}

export async function rejectProposal(userId, proposalId) {
  const proposal = await claim(userId, proposalId, 'rejected');
  await writeLog(userId, {
    ...entryOf(proposal),
    decision: 'rejected',
    status: 'done',
  });
}

const canBeUndone = ({ tool, decision, status }) =>
  ['ran', 'approved'].includes(decision) && status === 'done' && Boolean(TOOLS[tool]?.undo);

async function toEntries(userId, found) {
  const undone = await CoachLog.distinct('undoOf', {
    userId,
    undoOf: { $in: found.map(({ _id }) => _id) },
  });
  const undoneIds = new Set(undone.map(String));
  return found.map((entry) => ({
    id: entry.id,
    tool: entry.tool,
    decision: entry.decision,
    status: entry.status,
    summary: entry.summary,
    reason: entry.reason,
    why: entry.decision === 'refused' ? (entry.result?.why ?? '') : '',
    createdAt: entry.createdAt.toISOString(),
    undone: undoneIds.has(entry.id),
    canUndo: canBeUndone(entry) && !undoneIds.has(entry.id),
  }));
}

// Some entries of the log, by ID.
export async function getActions(userId, ids) {
  const found = await CoachLog.find({ userId, _id: { $in: ids } });
  const entries = await toEntries(userId, found);
  return new Map(
    entries.map(({ id, summary, undone, canUndo }) => [id, { id, summary, undone, canUndo }]),
  );
}

export async function listLog(userId, { cursor, limit }) {
  const filter = { userId, ...(cursor && { _id: { $lt: cursor } }) };
  const found = await CoachLog.find(filter)
    .sort({ _id: -1 })
    .limit(limit + 1);
  const page = found.slice(0, limit);
  return {
    entries: await toEntries(userId, page),
    nextCursor: found.length > limit ? page.at(-1).id : null,
  };
}

export async function undoLogEntry(userId, entryId) {
  const entry = /^[0-9a-f]{24}$/.test(entryId)
    ? await CoachLog.findOne({ _id: entryId, userId })
    : null;
  if (!entry) throw notFound('Entry');
  const again = conflict('This was already undone or cannot be undone.');
  if (!canBeUndone(entry) || (await CoachLog.exists({ undoOf: entry._id }))) throw again;

  await TOOLS[entry.tool].undo(userId, entry.input, entry.result);
  const { tool, level, input, summary } = entry;
  const undone = { decision: 'undone', status: 'done', undoOf: entry._id };
  await writeLog(userId, { tool, level, input, summary, ...undone });
}
