// Recommended password policies and the combined score, ported from Odoo 20
// addons/auth_password_policy/static/src/password_policy.js.

import { type PasswordPolicyLimits, normalizePolicyLimits, scorePassword } from './policy';

/**
 * The recommended policies of Shay (2016), as cited by Odoo: 2word16 and
 * 3class12. Odoo keeps them in `recommendations.policies`.
 *
 * Odoo 20 source: addons/auth_password_policy/static/src/password_policy.js:88-109
 */
export const RECOMMENDED_POLICIES: readonly PasswordPolicyLimits[] = [
  normalizePolicyLimits({ minlength: 16, minwords: 2 }),
  normalizePolicyLimits({ minlength: 12, minclasses: 3 }),
];

/**
 * Score of the recommendation policy: the best score of its policies.
 *
 * Odoo 20 source: addons/auth_password_policy/static/src/password_policy.js:101-104
 * (`recommendations.score`).
 */
export function scoreRecommendations(password: string): number {
  return Math.max(...RECOMMENDED_POLICIES.map((limits) => scorePassword(password, limits)));
}

/**
 * Combined meter score: the requirement score to the fourth power times
 * `0.5 + recommendationScore² / 2`. It grows with both scores and is 1 only
 * when both are 1.
 *
 * Odoo 20 source: addons/auth_password_policy/static/src/password_policy.js:73-86
 * (`computeScore`). Odoo's default `recommendations = recommendations` is
 * self-referential and unusable when the argument is omitted; every caller
 * passes the recommendation policy (password_meter.js:43), so the port
 * defaults to RECOMMENDED_POLICIES instead.
 */
export function computePasswordScore(
  password: string,
  required: PasswordPolicyLimits,
  recommended: readonly PasswordPolicyLimits[] = RECOMMENDED_POLICIES,
): number {
  const requirementScore = scorePassword(password, required);
  const recommendationScore = Math.max(
    ...recommended.map((limits) => scorePassword(password, limits)),
  );
  return Math.pow(requirementScore, 4) * (0.5 + Math.pow(recommendationScore, 2) / 2);
}
