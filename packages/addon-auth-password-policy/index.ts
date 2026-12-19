// Public entry point: pure ports of Odoo 20 auth_password_policy behavior
// (password policy limits, scoring, recommendation and meter decisions, the
// minimum-length default and settings clamp, and the server-side failure
// messages). Implementation lives in lib/ and is private
// (packages/README.md). The ORM writes, controllers, views, assets, CSS and
// translations are not ported; docs/diff/auth-password-policy.md maps every
// method to ported, gap or out of scope.

export type { PasswordPolicyLimits } from './lib/policy';
export { describePolicy, normalizePolicyLimits, scorePassword } from './lib/policy';

export { RECOMMENDED_POLICIES, computePasswordScore, scoreRecommendations } from './lib/scoring';

export type { PasswordStrength, PasswordStrengthRange } from './lib/meter';
export {
  PASSWORD_STRENGTH_RANGES,
  classifyPasswordStrength,
  passwordMeterTitle,
} from './lib/meter';

export type { PasswordPolicy } from './lib/users';
export {
  DEFAULT_MINIMUM_PASSWORD_LENGTH,
  MINIMUM_PASSWORD_LENGTH_PARAMETER,
  PasswordPolicyError,
  checkPasswordPolicy,
  collectPasswordPolicyFailures,
  getPasswordPolicy,
  normalizeMinimumLength,
  passwordPolicyFailureMessage,
} from './lib/users';
