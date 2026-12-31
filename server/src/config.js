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
  })
  .superRefine((env, context) => {
    if (env.NODE_ENV !== 'production') return;
    for (const name of ['MONGODB_URI', 'CORS_ORIGINS']) {
      if (!env[name]) {
        context.addIssue({ code: 'custom', path: [name], message: 'is required in production' });
      }
    }
  });

export function loadConfig(env) {
  const result = schema.safeParse(env);
  if (!result.success) {
    // Names and rules only: the values may contain credentials.
    const problems = result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
    throw new Error(`Invalid environment configuration\n${problems.join('\n')}`);
  }
  const { PORT, LOG_LEVEL, MONGODB_URI, CORS_ORIGINS } = result.data;
  return Object.freeze({
    port: PORT,
    logLevel: LOG_LEVEL,
    mongodbUri: MONGODB_URI ?? 'mongodb://127.0.0.1:27017/lifeverse',
    corsOrigins: CORS_ORIGINS ?? ['http://localhost:5173'],
  });
}
