// Pure port of website_cf_turnstile's configuration surface: the two
// res.config.settings fields (models/res_config_settings.py:9-10), the
// ir.config_parameter keys they read and write, the session key ir.http adds
// (models/ir_http.py:21-23) and the keys data/neutralize.sql blanks.

export const TURNSTILE_SITE_KEY_PARAM = 'cf.turnstile_site_key';
export const TURNSTILE_SECRET_KEY_PARAM = 'cf.turnstile_secret_key';

/** Session info key for the public site key (ir_http.py:23). */
export const TURNSTILE_SITE_KEY_SESSION_KEY = 'turnstile_site_key';

export interface TurnstileSettingField {
  /** Field name on res.config.settings. */
  readonly name: 'turnstile_site_key' | 'turnstile_secret_key';
  /** English field label (msgid). */
  readonly string: string;
  /** ir.config_parameter key the field reads and writes. */
  readonly configParameter: string;
  /** Access group required to see and edit the field. */
  readonly groups: string;
}

/** The two Char fields of res.config_settings.py. */
export const TURNSTILE_SETTING_FIELDS: readonly TurnstileSettingField[] = [
  {
    name: 'turnstile_site_key',
    string: 'CF Site Key',
    configParameter: TURNSTILE_SITE_KEY_PARAM,
    groups: 'base.group_system',
  },
  {
    name: 'turnstile_secret_key',
    string: 'CF Secret Key',
    configParameter: TURNSTILE_SECRET_KEY_PARAM,
    groups: 'base.group_system',
  },
];

/** Keys data/neutralize.sql sets to the empty string. */
export const TURNSTILE_NEUTRALIZED_PARAMS: readonly string[] = [
  TURNSTILE_SITE_KEY_PARAM,
  TURNSTILE_SECRET_KEY_PARAM,
];

/**
 * data/neutralize.sql as a pure map transform: existing Turnstile parameters
 * become empty strings, absent ones are not created and every other entry is
 * kept.
 */
export function neutralizeTurnstileParameters(
  parameters: Readonly<Record<string, string>>,
): Record<string, string> {
  const neutralized: Record<string, string> = { ...parameters };
  for (const key of TURNSTILE_NEUTRALIZED_PARAMS) {
    if (key in neutralized) {
      neutralized[key] = '';
    }
  }
  return neutralized;
}
