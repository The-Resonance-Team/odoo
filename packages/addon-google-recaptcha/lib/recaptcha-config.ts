// reCAPTCHA configuration parameters, defaults and the session-info decision.
// Source: odoo-old/addons/google_recaptcha/models/ir_http.py and
// res_config_settings.py (pinned 67611077d3ee).

/** The ir.config_parameter keys declared by the settings fields. */
export const RECAPTCHA_CONFIG_KEYS = {
  enabled: 'enable_recaptcha',
  publicKey: 'recaptcha_public_key',
  privateKey: 'recaptcha_private_key',
  minScore: 'recaptcha_min_score',
} as const;

/** session_info key read by the frontend ReCaptcha class (recaptcha.js:10). */
export const RECAPTCHA_SESSION_PUBLIC_KEY = 'recaptcha_public_key';

/** Field defaults: res_config_settings.py:9 (Boolean) and :16 (Float "0.7"). */
export const DEFAULT_RECAPTCHA_ENABLED = true;
export const DEFAULT_RECAPTCHA_MIN_SCORE = 0.7;

/**
 * ir.config_parameter.get_bool('enable_recaptcha', True): a missing or
 * undefined parameter keeps the default. res_config_settings.py:9,
 * ir_http.py:29,43.
 */
export function resolveRecaptchaEnabled(value: boolean | null | undefined): boolean {
  return value ?? DEFAULT_RECAPTCHA_ENABLED;
}

/**
 * ir.config_parameter.get_float('recaptcha_min_score', 0.7): a missing or
 * undefined parameter keeps the default. res_config_settings.py:12-17,
 * ir_http.py:82.
 */
export function resolveRecaptchaMinScore(value: number | null | undefined): number {
  return value ?? DEFAULT_RECAPTCHA_MIN_SCORE;
}

/** The caller-supplied configuration values the addon reads. */
export interface RecaptchaConfigInput {
  readonly enabled?: boolean | null;
  readonly publicKey?: string | null;
}

/**
 * _add_public_key_to_session_info (ir_http.py:25-33): add the site key to the
 * session info only when it is non-empty and reCAPTCHA is enabled. Odoo
 * mutates the dict in place and returns it; so does this port.
 */
export function addPublicKeyToSessionInfo<T extends Record<string, unknown>>(
  sessionInfo: T,
  config: RecaptchaConfigInput = {},
): T {
  const enabled = resolveRecaptchaEnabled(config.enabled);
  const publicKey = config.publicKey ?? '';
  if (publicKey && enabled) {
    (sessionInfo as Record<string, unknown>)[RECAPTCHA_SESSION_PUBLIC_KEY] = publicKey;
  }
  return sessionInfo;
}
