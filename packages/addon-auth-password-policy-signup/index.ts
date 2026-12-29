// Public entry point: pure ports of Odoo 20 auth_password_policy_signup
// behavior. Implementation lives in lib/ and is private
// (packages/README.md). Controllers, OWL components, QWeb views, DOM access,
// assets and translations are not ported; docs/diff/auth_password_policy_signup.md
// maps every method to ported, gap or out of scope.

export {
  AUTH_PASSWORD_POLICY_MODULE,
  configInt,
  frontendTranslationModules,
  signupConfigWithPasswordPolicy,
} from './lib/signup';
export type { SignupConfig } from './lib/signup';

export {
  hasMinlength,
  meterVisible,
  parseMinlengthAttribute,
  passwordFromInput,
  passwordMeterSetup,
  passwordMeterState,
  requiredPolicy,
} from './lib/password-meter';
export type {
  PasswordInput,
  PasswordMeterSetup,
  PasswordMeterState,
  PasswordPolicyConfig,
} from './lib/password-meter';
