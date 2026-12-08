import { z } from 'zod';

/** An empty env value means "absent", never an empty string or a coerced zero. */
const blankToUndefined = (value: unknown): unknown => (value === '' ? undefined : value);

const optionalText = z.preprocess(blankToUndefined, z.string().min(1).optional());

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(65535).default(3000)),
    WEB_ORIGIN: z.preprocess(blankToUndefined, z.url()),
    DATABASE_URL: z.preprocess(blankToUndefined, z.string().min(1)),
    SHADOW_DATABASE_URL: z.preprocess(blankToUndefined, z.string().min(1)),

    // Presence gates: no defaults, so absence can be locked in a spec.
    OBSERVE_APP_KEY: optionalText,
    OBSERVE_APP_SECRET: optionalText,

    STORAGE_DRIVER: z.enum(['s3']).default('s3'),
    S3_ENDPOINT: optionalText,
    S3_REGION: z.string().min(1).default('auto'),
    S3_BUCKET: optionalText,
    AWS_ACCESS_KEY_ID: optionalText,
    AWS_SECRET_ACCESS_KEY: optionalText,

    MAIL_TRANSPORT: z.enum(['file']).default('file'),
    MAIL_ROOT: z.string().min(1).default('./storage/mail'),
    MAIL_FROM: z.string().min(1).default('Odoo Rewrite <no-reply@localhost>'),
  })
  .superRefine((env, ctx) => {
    if (env.STORAGE_DRIVER === 's3') {
      for (const key of [
        'S3_ENDPOINT',
        'S3_BUCKET',
        'AWS_ACCESS_KEY_ID',
        'AWS_SECRET_ACCESS_KEY',
      ] as const) {
        if (!env[key]) {
          ctx.addIssue({
            code: 'custom',
            path: [key],
            message: `${key} is required when STORAGE_DRIVER=s3`,
          });
        }
      }
    }
    if (env.NODE_ENV === 'production' && env.WEB_ORIGIN.startsWith('http://')) {
      ctx.addIssue({
        code: 'custom',
        path: ['WEB_ORIGIN'],
        message: 'WEB_ORIGIN must use https in production',
      });
    }
    if (
      (env.OBSERVE_APP_KEY && !env.OBSERVE_APP_SECRET) ||
      (!env.OBSERVE_APP_KEY && env.OBSERVE_APP_SECRET)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['OBSERVE_APP_KEY', 'OBSERVE_APP_SECRET'],
        message: 'OBSERVE_APP_KEY and OBSERVE_APP_SECRET must be set together',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;
