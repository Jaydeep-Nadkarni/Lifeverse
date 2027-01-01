const TIMEOUT_MS = 20_000;
// For all attempts together, because someone is waiting.
const TOTAL_TIMEOUT_MS = 45_000;
const MAX_OUTPUT_TOKENS = 1500;

const GROQ_MODEL = 'openai/gpt-oss-120b';
// Has limits of its own, so it can step in when the first one is used up for now.
const GROQ_BACKUP_MODEL = 'openai/gpt-oss-20b';
// Free models that do not train on what they are sent. OpenRouter tries them in this order.
const OPENROUTER_MODELS = [
  'z-ai/glm-5.3:free',
  'google/gemma-4-31b-it:free',
  'google/gemma-4-26b-a4b-it:free',
];

// Says only that it failed and how. Never carries the key or what was sent.
export class ModelError extends Error {
  constructor(reason) {
    super(`The language model failed: ${reason}`);
    this.name = 'ModelError';
  }
}

const groq = (apiKey, model) => ({
  name: model,
  url: 'https://api.groq.com/openai/v1/chat/completions',
  apiKey,
  options: {
    model,
    max_completion_tokens: MAX_OUTPUT_TOKENS,
    reasoning_effort: 'low',
    include_reasoning: false,
  },
});
const openRouter = (apiKey) => ({
  name: OPENROUTER_MODELS[0],
  url: 'https://openrouter.ai/api/v1/chat/completions',
  apiKey,
  options: {
    models: OPENROUTER_MODELS,
    max_tokens: MAX_OUTPUT_TOKENS,
    reasoning: { effort: 'low', exclude: true },
    // Only providers that neither keep nor train on it.
    provider: { data_collection: 'deny' },
  },
});

async function ask({ name, url, apiKey, options }, { messages, tools, mustCall }, timeoutMs) {
  let response;
  let body;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...options,
        messages,
        ...(tools.length > 0 && { tools, tool_choice: mustCall ? 'required' : 'auto' }),
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    body = await response.json();
  } catch (error) {
    throw new ModelError(error.name === 'TimeoutError' ? 'timeout' : 'no usable answer');
  }
  if (!response.ok) throw new ModelError(`status ${response.status}`);

  const answer = body.choices?.[0]?.message;
  const calls = answer?.tool_calls ?? [];
  if (!answer?.content && calls.length === 0) throw new ModelError('empty answer');
  return {
    model: body.model ?? name,
    text: tidy(answer.content ?? ''),
    toolCalls: calls.map((call) => ({
      id: call.id,
      name: call.function?.name,
      arguments: tidy(call.function?.arguments),
    })),
    message: {
      role: 'assistant',
      content: answer.content ?? '',
      ...(calls.length > 0 && { tool_calls: calls }),
    },
  };
}

// Models like narrow spaces and special hyphens, which look like none at all: "30minutes".
export const tidy = (text) =>
  text?.replace(/[\u00a0\u2007-\u200a\u202f]/g, ' ').replace(/[\u2010\u2011]/g, '-');

/**
 * The only file that knows the providers. Each one steps in when the one before it fails or is used
 * up. Returns undefined without any key.
 *
 * `complete` takes messages, tool definitions and whether one of the tools has to be called, and
 * gives back { model, text, toolCalls: [{ id, name, arguments }], message }, where `message` is what
 * has to be sent back with the tool results.
 */
export function createModel({
  groqApiKey,
  groqModel = GROQ_MODEL,
  openRouterApiKey,
  timeoutMs = TIMEOUT_MS,
}) {
  const attempts = [
    ...(groqApiKey
      ? [...new Set([groqModel, GROQ_BACKUP_MODEL])].map((name) => groq(groqApiKey, name))
      : []),
    // Free models are often busy for a moment, so they get a second chance.
    ...(openRouterApiKey ? [openRouter(openRouterApiKey), openRouter(openRouterApiKey)] : []),
  ];
  if (attempts.length === 0) return undefined;

  async function complete(input) {
    const endsAt = Date.now() + TOTAL_TIMEOUT_MS;
    let failure;
    for (const attempt of attempts) {
      const left = endsAt - Date.now();
      if (left <= 0) break;
      try {
        return await ask(attempt, input, Math.min(timeoutMs, left));
      } catch (error) {
        if (!(error instanceof ModelError)) throw error;
        failure = error;
      }
    }
    throw failure;
  }
  return { complete };
}
