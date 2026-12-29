// Pure port of website_cf_turnstile's frontend interaction decisions
// (static/src/interactions/*.js and turnstile.xml). DOM insertion and
// removal, the interaction registry, global callbacks and the dialog service
// stay with the caller.

/** TurnStile.turnstileURL (turnstile.js:6). */
export const TURNSTILE_SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js';

/** data-response-field-name in turnstile.xml:11. */
export const TURNSTILE_RESPONSE_FIELD_NAME = 'turnstile_captcha';

/** TurnstileCaptcha.selector (turnstile_captcha.js:9). */
export const TURNSTILE_CAPTCHA_SELECTOR = 'form[data-captcha]';

/** `dataset.captcha || "generic"` (turnstile_captcha.js:18). */
export const TURNSTILE_GENERIC_ACTION = 'generic';

/** The action the website form patch passes (form.js:22). */
export const TURNSTILE_WEBSITE_FORM_ACTION = 'website_form';

/** The submit button the captcha interaction disables (turnstile_captcha.js:20). */
export const TURNSTILE_SUBMIT_BUTTON_SELECTOR = 'button[type="submit"]';

/** The send element the website form patch disables (form.js:23). */
export const TURNSTILE_FORM_SEND_SELECTOR = '.s_website_form_send, .o_website_form_send';

/** Classes disableSubmit adds (turnstile.js:87-94). */
export const TURNSTILE_DISABLED_CLASSES = ['disabled', 'cf_form_disabled'] as const;

/** Selectors TurnStile.clean uses (turnstile.js:78-85). */
export const TURNSTILE_CLEANUP_SELECTORS = {
  submitButtons: '.cf_form_disabled',
  turnstileElements: '.s_turnstile',
} as const;

export type TurnstileAppearance = 'always' | 'interaction-only';

/**
 * `cf=show` makes the widget always visible, otherwise it appears only when
 * an interaction is needed (turnstile.js:9-10).
 */
export function turnstileAppearance(search: string): TurnstileAppearance {
  return new URLSearchParams(search).get('cf') === 'show' ? 'always' : 'interaction-only';
}

export interface TurnstileContainerOptions {
  readonly action: string;
  readonly additionalClasses?: string | null;
  readonly appearance?: string | null;
  readonly beforeInteractiveGlobalCallback?: string | null;
  readonly errorGlobalCallback?: string | null;
  readonly executeGlobalCallback?: string | null;
  readonly sitekey?: string | null;
  readonly style?: string | null;
}

/**
 * The attributes of the turnstile_container template (turnstile.xml:4-14) as
 * passed by the constructor (turnstile.js:17-25). Defaults mirror the QWeb
 * expressions; data-sitekey and style are omitted when not given, as QWeb
 * omits undefined t-att attributes. The class whitespace is normalized.
 */
export function turnstileContainerAttributes(
  options: TurnstileContainerOptions,
): Record<string, string> {
  const attributes: Record<string, string> = {
    class: ['s_turnstile', 's_turnstile_container', 'cf-turnstile', options.additionalClasses]
      .filter(Boolean)
      .join(' '),
    'data-action': options.action,
    'data-appearance': options.appearance || 'interaction-only',
    'data-before-interactive-callback': options.beforeInteractiveGlobalCallback || '() => {}',
    'data-callback': options.executeGlobalCallback || '() => {}',
    'data-error-callback': options.errorGlobalCallback || '() => {}',
    'data-response-field-name': TURNSTILE_RESPONSE_FIELD_NAME,
  };
  if (options.sitekey != null) {
    attributes['data-sitekey'] = options.sitekey;
  }
  if (options.style != null) {
    attributes.style = options.style;
  }
  return attributes;
}

export interface TurnstileRemoteScript {
  readonly id: string;
  readonly class: string;
  readonly src: string;
}

/**
 * The turnstile_remote_script template (turnstile.xml:16-18) with the URL
 * decision of turnstile.js:57-59: only load api.js when the library has not
 * rendered yet, otherwise an empty src.
 */
export function turnstileRemoteScript(hasTurnstileRender: boolean): TurnstileRemoteScript {
  return {
    id: 's_turnstile_remote_script',
    class: 's_turnstile',
    src: hasTurnstileRender ? '' : TURNSTILE_SCRIPT_URL,
  };
}

export interface TurnstileCallbackNames {
  readonly success: string;
  readonly becomeVisible: string;
}

/** Per-widget global callback names (turnstile.js:13-15). The id is the caller's. */
export function turnstileCallbackNames(id: string): TurnstileCallbackNames {
  return {
    success: `turnstileSuccess_${id}`,
    becomeVisible: `turnstileBecomeVisible_${id}`,
  };
}

export interface TurnstileValidationInput {
  readonly className: string;
  readonly style: string;
  readonly required: boolean;
}

/** The hidden input the constructor appends (turnstile.js:61-65). */
export const TURNSTILE_VALIDATION_INPUT: TurnstileValidationInput = {
  className: 'turnstile_captcha_valid',
  style: 'display: none;',
  required: true,
};

/** What the success callback applies to the validation input (turnstile.js:40-44). */
export const TURNSTILE_VALIDATION_SUCCESS = {
  value: 'done',
  required: false,
} as const;

export interface TurnstileCaptchaDecisionInput {
  readonly hasTurnstileElement: boolean;
  readonly siteKey?: string | null;
}

/** turnstile_captcha.js:16: no existing widget and a site key. */
export function shouldInsertTurnstileCaptcha(input: TurnstileCaptchaDecisionInput): boolean {
  return !input.hasTurnstileElement && Boolean(input.siteKey);
}

/** `dataset.captcha || "generic"` (turnstile_captcha.js:18). */
export function turnstileCaptchaAction(datasetCaptcha?: string | null): string {
  return datasetCaptcha || TURNSTILE_GENERIC_ACTION;
}

export interface TurnstileWebsiteFormDecisionInput extends TurnstileCaptchaDecisionInput {
  readonly hasNoRecaptchaClass: boolean;
}

/**
 * form.js:15-19: the form is not opted out, has no widget yet and a site key
 * exists.
 */
export function shouldInsertTurnstileInWebsiteForm(
  input: TurnstileWebsiteFormDecisionInput,
): boolean {
  return !input.hasNoRecaptchaClass && !input.hasTurnstileElement && Boolean(input.siteKey);
}

export interface TurnstileRenderDecisionInput {
  readonly hasTurnstileRender: boolean;
  readonly hasContainer: boolean;
  readonly hasIframe: boolean;
}

/** turnstile.js:111-121: render once, with the library loaded and no iframe yet. */
export function shouldRenderTurnstile(input: TurnstileRenderDecisionInput): boolean {
  return input.hasTurnstileRender && input.hasContainer && !input.hasIframe;
}

/** disableSubmit (turnstile.js:87-94). The class mutation is the caller's. */
export function shouldDisableTurnstileSubmit(classNames: readonly string[]): boolean {
  return !classNames.includes('disabled') && !classNames.includes('no_auto_disable');
}

/** The message throwTurnstileErrorCode throws (turnstile.js:29-33). */
export const TURNSTILE_ERROR_MESSAGE = 'Turnstile Error';

/** The error handler guard (error_handler.js:8). */
export function isTurnstileError(message: string): boolean {
  return message.includes(TURNSTILE_ERROR_MESSAGE);
}

/** The dialog title (error_handler.js:10). */
export const TURNSTILE_ERROR_DIALOG_TITLE = 'Cloudflare Turnstile Error';

/**
 * The dialog traceback (error_handler.js:11-17) with the code interpolated;
 * the English msgid, the caller translates it.
 */
export function turnstileErrorTraceback(code: string): string {
  return (
    'There was an error with Cloudflare Turnstile, the captcha system.\n' +
    'Please make sure your credentials for this service are properly set up.\n' +
    `The error code is: ${code}.\n` +
    'You can find more information about this error code here: https://developers.cloudflare.com/turnstile/reference/errors.'
  );
}
