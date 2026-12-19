// Password policy limits and scoring, ported from Odoo 20
// addons/auth_password_policy/static/src/password_policy.js.

/** Limits of a concrete password policy; each rule is disabled at 0. */
export interface PasswordPolicyLimits {
  /** Minimum number of characters. */
  minlength: number;
  /** Minimum number of words: runs of ASCII letters and digits. */
  minwords: number;
  /** Minimum number of classes among lowercase, uppercase, digit and other. */
  minclasses: number;
}

/**
 * Effective limits of a policy.
 *
 * Odoo 20 source: addons/auth_password_policy/static/src/password_policy.js:18-23
 * (`ConcretePolicy` constructor). Every limit is `value || 0`, so undefined,
 * null, 0 and NaN disable the rule, while a negative value is kept as given
 * (the settings onchange is what clamps the stored parameter).
 */
export function normalizePolicyLimits(
  input: Partial<PasswordPolicyLimits> = {},
): PasswordPolicyLimits {
  return {
    minlength: input.minlength || 0,
    minwords: input.minwords || 0,
    minclasses: input.minclasses || 0,
  };
}

/**
 * Human-readable requirements of a policy, joined with ", ".
 *
 * Odoo 20 source: addons/auth_password_policy/static/src/password_policy.js:24-36
 * (`ConcretePolicy.toString`). A limit is described only when it is greater
 * than 1, so 0 and 1 stay silent and a default policy describes as "".
 */
export function describePolicy(limits: PasswordPolicyLimits): string {
  const messages: string[] = [];
  if (limits.minlength > 1) {
    messages.push(`at least ${limits.minlength} characters`);
  }
  if (limits.minwords > 1) {
    messages.push(`at least ${limits.minwords} words`);
  }
  if (limits.minclasses > 1) {
    messages.push(`at least ${limits.minclasses} character classes`);
  }
  return messages.join(', ');
}

/**
 * Scores a password against one policy, between 0 and 1.
 *
 * Odoo 20 source: addons/auth_password_policy/static/src/password_policy.js:38-70
 * (`ConcretePolicy.score`). An empty password scores 0. The score is the
 * product of three ratios clamped to 1:
 *
 * - length: `password.length / minlength`;
 * - words: `wordCount / minwords`, where a word is a run of ASCII letters and
 *   digits (`/[^\W_]+/`, which excludes `_`), or exactly 1 when `minwords` is
 *   0 (the only explicit zero check);
 * - classes: `classes / minclasses`, counting lowercase, uppercase, digit and
 *   any other character (the complement of `[A-Za-z\d]`, so the split is
 *   ASCII-based).
 *
 * A 0 `minlength` or `minclasses` divides by zero: for a non-empty password
 * that is Infinity, clamped to 1.
 */
export function scorePassword(password: string, limits: PasswordPolicyLimits): number {
  if (!password) {
    return 0;
  }
  const lengthScore = Math.min(password.length / limits.minlength, 1.0);
  const wordCount = password.split(/[^\W_]+/).length - 1;
  const wordScore = limits.minwords !== 0 ? Math.min(wordCount / limits.minwords, 1.0) : 1.0;
  const classes =
    (/[a-z]/.test(password) ? 1 : 0) +
    (/[A-Z]/.test(password) ? 1 : 0) +
    (/\d/.test(password) ? 1 : 0) +
    (/[^A-Za-z\d]/.test(password) ? 1 : 0);
  const classesScore = Math.min(classes / limits.minclasses, 1.0);
  return lengthScore * wordScore * classesScore;
}
