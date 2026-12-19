// The pure decisions of the reCAPTCHA frontend: the script URL, the token
// result and the form-submit plan. Source:
// odoo-old/addons/google_recaptcha/static/src/js/recaptcha.js and
// static/src/interactions/recaptcha_form.js (pinned 67611077d3ee).
// Loading assets, calling window.grecaptcha and touching the DOM are the
// caller's.

/** _t("reCAPTCHA disabled or no site key has been configured. ...") (recaptcha.js:37). */
export const RECAPTCHA_DISABLED_MESSAGE =
  'reCAPTCHA disabled or no site key has been configured. Please check your settings.';

/** _t("The recaptcha site key is invalid.") (recaptcha.js:47). */
export const RECAPTCHA_INVALID_SITE_KEY_MESSAGE = 'The recaptcha site key is invalid.';

/** this.el.dataset.captcha || "generic" (recaptcha_form.js:36). */
export const DEFAULT_RECAPTCHA_ACTION = 'generic';

/** The hidden input the form interaction inserts (recaptcha_form.js:42-44). */
export const RECAPTCHA_TOKEN_INPUT_NAME = 'recaptcha_token_response';

/**
 * loadLibs (recaptcha.js:18-25): the library is only loaded when a public key
 * is configured; otherwise the method returns false.
 */
export function isRecaptchaClientEnabled(publicKey: string | null | undefined): boolean {
  return Boolean(publicKey);
}

/**
 * The grecaptcha script URL (recaptcha.js:20): the site key is URL-encoded in
 * the render query parameter.
 */
export function buildRecaptchaScriptUrl(publicKey: string): string {
  return `https://www.recaptcha.net/recaptcha/api.js?render=${encodeURIComponent(publicKey)}`;
}

/** What getToken resolves to (recaptcha.js:34-50). */
export type RecaptchaTokenResult =
  | { readonly kind: 'token'; readonly token: string }
  | { readonly kind: 'message'; readonly message: string }
  | { readonly kind: 'error'; readonly error: string };

/**
 * getToken (recaptcha.js:34-50): without a public key it returns the disabled
 * message; otherwise it executes the caller's grecaptcha call and turns a
 * rejection into the invalid-site-key message.
 */
export async function resolveRecaptchaToken(
  publicKey: string | null | undefined,
  execute: () => Promise<string>,
): Promise<RecaptchaTokenResult> {
  if (!publicKey) {
    return { kind: 'message', message: RECAPTCHA_DISABLED_MESSAGE };
  }
  try {
    return { kind: 'token', token: await execute() };
  } catch {
    return { kind: 'error', error: RECAPTCHA_INVALID_SITE_KEY_MESSAGE };
  }
}

/** The action sent to grecaptcha (recaptcha_form.js:36). */
export function resolveRecaptchaAction(captchaData: string | null | undefined): string {
  return captchaData || DEFAULT_RECAPTCHA_ACTION;
}

/** The DOM state onSubmit reads (recaptcha_form.js:31,38). */
export interface RecaptchaFormSubmitInput {
  readonly hasTokenInput: boolean;
  readonly token?: string | null;
}

/** What onSubmit does with the submit event (recaptcha_form.js:26-48). */
export interface RecaptchaFormSubmitPlan {
  readonly preventDefault: boolean;
  readonly submit: boolean;
  readonly tokenInput: {
    readonly name: string;
    readonly type: 'hidden';
    readonly value: string;
  } | null;
}

/**
 * onSubmit (recaptcha_form.js:26-48): when the form already carries the token
 * input nothing happens; otherwise the event is prevented, the token is
 * fetched, a hidden input is only inserted for a truthy token (never an
 * "undefined" value) and the form is submitted programmatically.
 */
export function planRecaptchaFormSubmit(input: RecaptchaFormSubmitInput): RecaptchaFormSubmitPlan {
  if (input.hasTokenInput) {
    return { preventDefault: false, submit: false, tokenInput: null };
  }
  return {
    preventDefault: true,
    submit: true,
    tokenInput: input.token
      ? { name: RECAPTCHA_TOKEN_INPUT_NAME, type: 'hidden', value: input.token }
      : null,
  };
}
