// Public entry point: pure ports of Odoo 20 google_recaptcha behavior.
// Implementation lives in lib/ and is private (packages/README.md). The HTTP
// call to Google, the request/session plumbing, the asset loading, the DOM
// and the settings views are not ported; docs/diff/google-recaptcha.md maps
// every method to ported, gap or out of scope.

export type { RecaptchaConfigInput } from './lib/recaptcha-config';
export {
  DEFAULT_RECAPTCHA_ENABLED,
  DEFAULT_RECAPTCHA_MIN_SCORE,
  RECAPTCHA_CONFIG_KEYS,
  RECAPTCHA_SESSION_PUBLIC_KEY,
  addPublicKeyToSessionInfo,
  resolveRecaptchaEnabled,
  resolveRecaptchaMinScore,
} from './lib/recaptcha-config';

export type {
  RecaptchaVerifyCall,
  RecaptchaVerificationResult,
  RecaptchaVerifyInput,
  RecaptchaVerifyOptions,
  RecaptchaVerifyPayload,
  RecaptchaVerifyTransport,
} from './lib/recaptcha-verify';
export {
  buildRecaptchaVerifyPayload,
  classifyRecaptchaResponse,
  classifyRecaptchaVerifyOutcome,
  verifyRecaptchaToken,
} from './lib/recaptcha-verify';

export type { RecaptchaRequestOutcome } from './lib/recaptcha-request';
export {
  RECAPTCHA_TOKEN_PARAM,
  planRecaptchaRequestCheck,
  takeRecaptchaToken,
} from './lib/recaptcha-request';

export type {
  RecaptchaFormSubmitInput,
  RecaptchaFormSubmitPlan,
  RecaptchaTokenResult,
} from './lib/recaptcha-client';
export {
  DEFAULT_RECAPTCHA_ACTION,
  RECAPTCHA_DISABLED_MESSAGE,
  RECAPTCHA_INVALID_SITE_KEY_MESSAGE,
  RECAPTCHA_TOKEN_INPUT_NAME,
  buildRecaptchaScriptUrl,
  isRecaptchaClientEnabled,
  planRecaptchaFormSubmit,
  resolveRecaptchaAction,
  resolveRecaptchaToken,
} from './lib/recaptcha-client';
