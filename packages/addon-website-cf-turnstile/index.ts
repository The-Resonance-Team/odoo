// Public entry point: pure ports of Odoo 20 website_cf_turnstile behavior.
// Implementation lives in lib/ and is private (packages/README.md); ORM
// wiring, HTTP, DOM, QWeb rendering, assets and translations stay with the
// caller. docs/diff/website_cf_turnstile.md maps every method to ported, gap
// or out of scope.

export type {
  TurnstileParams,
  TurnstileRequestFailure,
  TurnstileResultInput,
  TurnstileVerificationFailure,
  TurnstileVerifyOutcome,
  TurnstileVerifyPayloadInput,
  TurnstileVerifyResponse,
  TurnstileVerifyResult,
} from './lib/turnstile-server';
export {
  TURNSTILE_ERROR_MESSAGES,
  TURNSTILE_TOKEN_PARAM,
  TURNSTILE_VERIFY_TIMEOUT_SECONDS,
  TURNSTILE_VERIFY_URL,
  buildTurnstileVerifyPayload,
  decideTurnstileResult,
  getTurnstileVerificationFailure,
  interpretTurnstileResponse,
  takeTurnstileToken,
  turnstileResultForRequestFailure,
  withTurnstileSiteKey,
} from './lib/turnstile-server';

export type { TurnstileSettingField } from './lib/turnstile-settings';
export {
  TURNSTILE_NEUTRALIZED_PARAMS,
  TURNSTILE_SECRET_KEY_PARAM,
  TURNSTILE_SETTING_FIELDS,
  TURNSTILE_SITE_KEY_PARAM,
  TURNSTILE_SITE_KEY_SESSION_KEY,
  neutralizeTurnstileParameters,
} from './lib/turnstile-settings';

export type {
  TurnstileAppearance,
  TurnstileCallbackNames,
  TurnstileCaptchaDecisionInput,
  TurnstileContainerOptions,
  TurnstileRemoteScript,
  TurnstileRenderDecisionInput,
  TurnstileValidationInput,
  TurnstileWebsiteFormDecisionInput,
} from './lib/turnstile-frontend';
export {
  TURNSTILE_CAPTCHA_SELECTOR,
  TURNSTILE_CLEANUP_SELECTORS,
  TURNSTILE_DISABLED_CLASSES,
  TURNSTILE_ERROR_DIALOG_TITLE,
  TURNSTILE_ERROR_MESSAGE,
  TURNSTILE_FORM_SEND_SELECTOR,
  TURNSTILE_GENERIC_ACTION,
  TURNSTILE_RESPONSE_FIELD_NAME,
  TURNSTILE_SCRIPT_URL,
  TURNSTILE_SUBMIT_BUTTON_SELECTOR,
  TURNSTILE_VALIDATION_INPUT,
  TURNSTILE_VALIDATION_SUCCESS,
  TURNSTILE_WEBSITE_FORM_ACTION,
  isTurnstileError,
  shouldDisableTurnstileSubmit,
  shouldInsertTurnstileCaptcha,
  shouldInsertTurnstileInWebsiteForm,
  shouldRenderTurnstile,
  turnstileAppearance,
  turnstileCallbackNames,
  turnstileCaptchaAction,
  turnstileContainerAttributes,
  turnstileErrorTraceback,
  turnstileRemoteScript,
} from './lib/turnstile-frontend';
