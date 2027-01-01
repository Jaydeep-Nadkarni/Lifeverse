import { z } from 'zod';

function isOrigin(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && url.origin === value;
  } catch {
    return false;
  }
}

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(0).max(65535).default(4000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    MONGODB_URI: z
      .string()
      .regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or mongodb+srv://')
      .optional(),
    CORS_ORIGINS: z
      .string()
      .transform((value) => value.split(',').map((origin) => origin.trim()))
      .refine((origins) => origins.every(isOrigin), {
        message: 'must be origins like https://example.com, separated by commas, no trailing slash',
      })
      .optional(),
    GOOGLE_CLIENT_ID: z
      .string()
      .regex(/^[\w-]+\.apps\.googleusercontent\.com$/, 'must end with .apps.googleusercontent.com')
      .optional(),
    GROQ_API_KEY: z
      .string()
      .regex(/^gsk_\w{20,}$/, 'must be a key from console.groq.com, which starts with gsk_')
      .optional(),
    GROQ_MODEL: z.string().optional(),
    OPENROUTER_API_KEY: z
      .string()
      .regex(/^sk-or-\S{20,}$/, 'must be a key from openrouter.ai, which starts with sk-or-')
      .optional(),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  })
  .superRefine((env, context) => {
    if (env.NODE_ENV !== 'production') return;
    for (const name of ['MONGODB_URI', 'CORS_ORIGINS', 'GOOGLE_CLIENT_ID']) {
      if (!env[name]) {
        context.addIssue({
          code: 'custom',
          path: [name],
          message: 'is required in production',
        });
      }
    }
  });

export function loadConfig(env) {
  // An empty value, as in a freshly copied .env.example, counts as not set.
  const filled = Object.fromEntries(Object.entries(env).filter(([, value]) => value !== ''));
  const result = schema.safeParse(filled);
  if (!result.success) {
    // Names and rules only: the values may contain credentials.
    const problems = result.error.issues.map(
      (issue) => `${issue.path.join('.')}: ${issue.message}`,
    );
    throw new Error(`Invalid environment configuration\n${problems.join('\n')}`);
  }
  const { data } = result;
  return Object.freeze({
    port: data.PORT,
    logLevel: data.LOG_LEVEL,
    mongodbUri: data.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/lifeverse',
    corsOrigins: data.CORS_ORIGINS ?? ['http://localhost:5173'],
    googleClientId: data.GOOGLE_CLIENT_ID,
    groqApiKey: data.GROQ_API_KEY,
    groqModel: data.GROQ_MODEL,
    openRouterApiKey: data.OPENROUTER_API_KEY,
    trustProxyHops: data.TRUST_PROXY_HOPS,
  });
}
