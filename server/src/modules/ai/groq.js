const ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const TIMEOUT_MS = 20_000;
const MAX_OUTPUT_TOKENS = 1500;
export const DEFAULT_MODEL = 'openai/gpt-oss-120b';
// Has limits of its own, so it can step in when the first one is used up for now.
const BACKUP_MODEL = 'openai/gpt-oss-20b';
const LIMIT_REACHED = 429;

// Says only that it failed and how. Never carries the key or what was sent.
export class ModelError extends Error {
  constructor(reason) {
    super(`The language model failed: ${reason}`);
    this.name = 'ModelError';
  }
}

/**
 * The only file that knows the provider. Takes messages, tool definitions and whether one of the
 * tools has to be called, and gives back
 * { text, toolCalls: [{ id, name, arguments }], message }, where `message` is what has to be sent
 * back with the tool results.
 */
export function createGroqModel({ apiKey, model = DEFAULT_MODEL, timeoutMs = TIMEOUT_MS }) {
  async function ask(name, { messages, tools, mustCall }) {
    try {
      const response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: name,
          messages,
          ...(tools.length > 0 && {
            tools,
            tool_choice: mustCall ? 'required' : 'auto',
          }),
          max_completion_tokens: MAX_OUTPUT_TOKENS,
          reasoning_effort: 'low',
          include_reasoning: false,
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      return { response, body: await response.json() };
    } catch (error) {
      throw new ModelError(error.name === 'TimeoutError' ? 'timeout' : 'no usable answer');
    }
  }

  async function complete(input) {
    let { response, body } = await ask(model, input);
    if (response.status === LIMIT_REACHED && model !== BACKUP_MODEL) {
      ({ response, body } = await ask(BACKUP_MODEL, input));
    }
    if (!response.ok) throw new ModelError(`status ${response.status}`);

    const answer = body.choices?.[0]?.message;
    if (!answer) throw new ModelError('empty answer');
    const calls = answer.tool_calls ?? [];
    return {
      text: answer.content ?? '',
      toolCalls: calls.map((call) => ({
        id: call.id,
        name: call.function?.name,
        arguments: call.function?.arguments,
      })),
      message: {
        role: 'assistant',
        content: answer.content ?? '',
        ...(calls.length > 0 && { tool_calls: calls }),
      },
    };
  }

  return { name: model, complete };
}
