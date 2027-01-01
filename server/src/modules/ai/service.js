import { ERROR_CODES } from '../../constants.js';
import { AppError } from '../../http/errors.js';
import { getToday } from '../users/service.js';
import { buildContext, describeWeek } from './context.js';
import { listMemories } from './memory.js';
import { CoachMessage } from './model.js';
import { getActions, handleToolCall, listProposals } from './policy.js';
import { SYSTEM_PROMPT, TONE_PROMPTS, wrapData } from './prompt.js';
import { ModelError, tidy } from './providers.js';
import { readSettings } from './settings.js';
import { SUPPORT_MESSAGE, showsCrisis } from './support.js';
import { TOOL_DEFINITIONS } from './tools.js';
import { giveTurnBack, takeTurn, turnsLeft } from './usage.js';

const SHOWN_MESSAGES = 40;
const REMEMBERED_MESSAGES = 8;
const MAX_ROUNDS = 3;
const MAX_CALLS_PER_ROUND = 8;
const MAX_REPLY = 2000;

const unavailable = () =>
  new AppError(
    503,
    ERROR_CODES.SERVICE_UNAVAILABLE,
    'The Coach is unavailable right now. Your summary above still works.',
  );

export async function getCoach(userId, { available }) {
  const { today } = await getToday(userId);
  const [settings, week, proposals, memories, messages, messagesLeft] = await Promise.all([
    readSettings(userId),
    describeWeek(userId),
    listProposals(userId),
    listMemories(userId),
    CoachMessage.find({ userId }).sort({ _id: -1 }).limit(SHOWN_MESSAGES),
    turnsLeft(userId, today, 'message'),
  ]);
  const actions = await getActions(
    userId,
    messages.flatMap((message) => message.actions),
  );
  return {
    available,
    settings,
    summary: week.lines,
    areas: week.areas,
    proposals,
    memories,
    messages: messages.reverse().map((message) => ({
      id: message.id,
      role: message.role,
      text: tidy(message.text), // Older answers were saved as they came.
      createdAt: message.createdAt.toISOString(),
      actions: message.actions.map((id) => actions.get(String(id))).filter(Boolean),
    })),
    messagesLeft,
  };
}

export const clearMessages = (userId) => CoachMessage.deleteMany({ userId });

// Returns { text, actions }: the answer, and the log entries of what was done on the way.
async function think(userId, { model, settings, text }) {
  const [context, earlier] = await Promise.all([
    buildContext(userId),
    CoachMessage.find({ userId }).sort({ _id: -1 }).limit(REMEMBERED_MESSAGES),
  ]);
  const messages = [
    { role: 'system', content: `${SYSTEM_PROMPT}\n\n${TONE_PROMPTS[settings.tone]}` },
    { role: 'user', content: wrapData(context) },
    ...earlier.reverse().map(({ role, text: content }) => ({
      role: role === 'coach' ? 'assistant' : 'user',
      content,
    })),
    { role: 'user', content: text },
  ];

  const outcomes = [];
  const actions = [];
  const result = (reply) => ({ text: reply, actions });
  for (let round = 0; round <= MAX_ROUNDS; round += 1) {
    // In the last round there are no tools, so an answer in words has to come.
    const tools = round < MAX_ROUNDS ? TOOL_DEFINITIONS : [];
    let answer;
    try {
      answer = await model.complete({ messages, tools });
    } catch (error) {
      // What was already done or suggested must not go unmentioned.
      if (error instanceof ModelError && outcomes.length > 0) {
        return result(outcomes.join('\n'));
      }
      throw error;
    }
    if (answer.toolCalls.length === 0 || tools.length === 0) {
      return result(answer.text.trim() || outcomes.join('\n'));
    }

    messages.push(answer.message);
    for (const [index, call] of answer.toolCalls.entries()) {
      const { logId, endsTurn, ...outcome } =
        index < MAX_CALLS_PER_ROUND
          ? await handleToolCall(userId, {
              ...call,
              settings,
              model: answer.model,
            })
          : { status: 'refused', why: 'Too many requests at once.' };
      if (endsTurn) return result(SUPPORT_MESSAGE);
      if (logId) actions.push(logId);
      if (outcome.summary) {
        const waiting = outcome.status === 'done' ? '' : 'Waiting for your yes: ';
        outcomes.push(`${waiting}${outcome.summary}`);
      }
      const content = wrapData(outcome);
      messages.push({
        role: 'tool',
        tool_call_id: call.id,
        name: call.name,
        content,
      });
    }
  }
  return result('');
}

export async function sendMessage(userId, text, { model, logger }) {
  const save = async ({ text: reply, actions = [] }) => {
    await CoachMessage.create(
      [
        { userId, role: 'user', text },
        { userId, role: 'coach', text: reply.slice(0, MAX_REPLY), actions },
      ],
      { ordered: true },
    );
    return getCoach(userId, { available: Boolean(model) });
  };
  // This comes before every switch and limit, and nothing is sent anywhere.
  if (showsCrisis(text)) return save({ text: SUPPORT_MESSAGE });

  const settings = await readSettings(userId);
  if (!settings.enabled) {
    throw new AppError(409, ERROR_CODES.CONFLICT, 'Turn the Coach on first.');
  }
  if (!model) throw unavailable();

  const { today } = await getToday(userId);
  await takeTurn(userId, today, 'message');
  let reply;
  try {
    reply = await think(userId, { model, settings, text });
    if (!reply.text) throw new ModelError('no answer in words');
  } catch (error) {
    await giveTurnBack(userId, today, 'message');
    if (!(error instanceof ModelError)) throw error;
    logger.warn({ reason: error.message }, 'Coach unavailable');
    throw unavailable();
  }
  return save(reply);
}
