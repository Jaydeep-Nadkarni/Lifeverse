import { ERROR_CODES } from '../../constants.js';
import { AppError } from '../../http/errors.js';
import { getToday } from '../users/service.js';
import { buildContext, describeWeek } from './context.js';
import { ModelError } from './groq.js';
import { CoachMessage, CoachSettings } from './model.js';
import { handleToolCall, listProposals } from './policy.js';
import { SYSTEM_PROMPT, wrapData } from './prompt.js';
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

async function readSettings(userId) {
  const found = await CoachSettings.findOne({ userId }).lean();
  const { enabled = false, autoGoals = true, autoTasks = true } = found ?? {};
  return { enabled, autoGoals, autoTasks };
}

const toMessage = ({ id, role, text, createdAt }) => ({
  id,
  role,
  text,
  createdAt: createdAt.toISOString(),
});

export async function getCoach(userId, { available }) {
  const { today } = await getToday(userId);
  const [settings, summary, proposals, messages, messagesLeft] = await Promise.all([
    readSettings(userId),
    describeWeek(userId),
    listProposals(userId),
    CoachMessage.find({ userId }).sort({ _id: -1 }).limit(SHOWN_MESSAGES),
    turnsLeft(userId, today, 'message'),
  ]);
  return {
    available,
    settings,
    summary,
    proposals,
    messages: messages.reverse().map(toMessage),
    messagesLeft,
  };
}

export async function updateSettings(userId, changes) {
  await CoachSettings.updateOne({ userId }, { $set: changes }, { upsert: true });
  return readSettings(userId);
}

export const clearMessages = (userId) => CoachMessage.deleteMany({ userId });

async function think(userId, { model, settings, text }) {
  const [context, earlier] = await Promise.all([
    buildContext(userId),
    CoachMessage.find({ userId }).sort({ _id: -1 }).limit(REMEMBERED_MESSAGES),
  ]);
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: wrapData(context) },
    ...earlier.reverse().map(({ role, text: content }) => ({
      role: role === 'coach' ? 'assistant' : 'user',
      content,
    })),
    { role: 'user', content: text },
  ];

  const outcomes = [];
  for (let round = 0; round <= MAX_ROUNDS; round += 1) {
    // In the last round there are no tools, so an answer in words has to come.
    const tools = round < MAX_ROUNDS ? TOOL_DEFINITIONS : [];
    let answer;
    try {
      answer = await model.complete({ messages, tools });
    } catch (error) {
      // What was already done or suggested must not go unmentioned.
      if (error instanceof ModelError && outcomes.length > 0) return outcomes.join('\n');
      throw error;
    }
    if (answer.toolCalls.length === 0 || tools.length === 0) {
      return answer.text.trim() || outcomes.join('\n') || null;
    }

    messages.push(answer.message);
    for (const [index, call] of answer.toolCalls.entries()) {
      const result =
        index < MAX_CALLS_PER_ROUND
          ? await handleToolCall(userId, {
              ...call,
              settings,
              model: model.name,
            })
          : { status: 'refused', why: 'Too many requests at once.' };
      if (result.endsTurn) return SUPPORT_MESSAGE;
      if (result.summary) {
        const waiting = result.status === 'done' ? '' : 'Waiting for your yes: ';
        outcomes.push(`${waiting}${result.summary}`);
      }
      const content = wrapData(result);
      messages.push({
        role: 'tool',
        tool_call_id: call.id,
        name: call.name,
        content,
      });
    }
  }
  return null;
}

export async function sendMessage(userId, text, { model, logger }) {
  const save = async (reply) => {
    await CoachMessage.create(
      [
        { userId, role: 'user', text },
        { userId, role: 'coach', text: reply.slice(0, MAX_REPLY) },
      ],
      { ordered: true },
    );
    return getCoach(userId, { available: Boolean(model) });
  };
  // This comes before every switch and limit, and nothing is sent anywhere.
  if (showsCrisis(text)) return save(SUPPORT_MESSAGE);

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
    if (!reply) throw new ModelError('no answer in words');
  } catch (error) {
    await giveTurnBack(userId, today, 'message');
    if (!(error instanceof ModelError)) throw error;
    logger.warn({ reason: error.message }, 'Coach unavailable');
    throw unavailable();
  }
  return save(reply);
}
