// Public entry point: pure ports of Odoo 20 auth_signup behavior (signup
// tokens, invitation values, signup and reset-password form decisions, user
// status). Implementation lives in lib/ and is private (packages/README.md).
// ORM writes, mail sending, HTTP routes, views and data are not ported;
// docs/diff/auth-signup.md maps every method to ported, gap or out of scope.

export { hashSign, SignupTokenError, verifyHashSigned } from './lib/hash-sign';
export type { HashSignOptions, VerifyHashSignedOptions } from './lib/hash-sign';

export {
  decodeSignupToken,
  DEFAULT_RESET_VALIDITY_HOURS,
  DEFAULT_SIGNUP_VALIDITY_HOURS,
  generateSignupToken,
  getLoginDate,
  matchesSignupPartner,
  partnerFromSignupToken,
  randomSignupToken,
  SIGNUP_TOKEN_ALPHABET,
  SIGNUP_TOKEN_LENGTH,
  SIGNUP_TOKEN_SCOPE,
  signupTokenExpirationHours,
  signupTokenPayload,
} from './lib/token';
export type {
  DecodeSignupTokenOptions,
  GenerateSignupTokenOptions,
  PartnerFromSignupTokenOptions,
  SignupExpirationOptions,
  SignupTokenPartner,
  SignupTokenPayload,
  SignupTokenValues,
} from './lib/token';

export {
  DEFAULT_INVITATION_SCOPE,
  getAuthSignupConfig,
  INSTALLED_INVITATION_SCOPE,
  INSTALLED_RESET_PASSWORD_ENABLED,
  INVITATION_SCOPE_PARAM,
  RESET_PASSWORD_PARAM,
  RESET_VALIDITY_PARAM,
  SIGNUP_VALIDITY_PARAM,
  signupInvitationScope,
} from './lib/config';
export type { AuthSignupConfig, AuthSignupConfigOptions } from './lib/config';

export {
  checkSignupCreateUser,
  checkTemplateUserValues,
  getSignupAuthParam,
  prepareSignupValues,
  retrieveSignupInfo,
} from './lib/signup';
export type {
  CheckSignupCreateUserOptions,
  CheckTemplateUserOptions,
  GetSignupAuthParamOptions,
  PrepareSignupOptions,
  RetrieveSignupInfoOptions,
  SignupAuthParam,
  SignupAuthPartner,
  SignupFailure,
  SignupFailureKind,
  SignupPartner,
  SignupPreparation,
  SignupTokenInfo,
  SignupTokenInfoPartner,
  SignupValues,
} from './lib/signup';

export {
  checkResetPasswordLinkAccess,
  missingEmailMessage,
  resetPasswordActionGate,
  resetPasswordMailErrorMessage,
  resetPasswordNotificationMessage,
  resetPasswordSignupType,
  resetPasswordTemplateKind,
  resolveResetPasswordTarget,
} from './lib/reset';
export type {
  ResetPasswordActionConditions,
  ResetPasswordActionGate,
  ResetPasswordTarget,
  ResetPasswordTemplateConditions,
  ResetUserSearch,
  ResetPasswordLinkAccess,
} from './lib/reset';

export {
  authPageGate,
  buildSignupQContext,
  prepareSignupFormValues,
  resetPasswordErrorOutcome,
  resetPasswordPostPlan,
  resetPasswordSuccessMessage,
  signupEmailRedirect,
  signupErrorOutcome,
  SIGN_UP_REQUEST_PARAMS,
  SINGLE_EMAIL_RE,
} from './lib/form';
export type {
  BuildSignupQContextOptions,
  PrepareSignupFormOptions,
  ResetPasswordErrorKind,
  ResetPasswordErrorOutcomeOptions,
  ResetPasswordPostPlan,
  SignupEmailRedirectOptions,
  SignupErrorKind,
  SignupErrorOutcomeOptions,
  SignupFormResult,
  SignupFormValues,
} from './lib/form';

export {
  computeUserState,
  formatInvitedUsers,
  planWebCreateUsers,
  selectInactiveWebCreateUsers,
  unregisteredReminderWindow,
} from './lib/user-state';
export type {
  ReminderWindow,
  UserState,
  UserStateFacts,
  WebCreateUserCandidate,
  WebCreateUsersPlan,
} from './lib/user-state';
