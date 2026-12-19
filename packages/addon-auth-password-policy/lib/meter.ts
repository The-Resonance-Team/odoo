// Password strength meter decisions, ported from Odoo 20
// addons/auth_password_policy/static/src/password_meter.js.

import { type PasswordPolicyLimits, describePolicy } from './policy';

/** One strength band of the meter: its CSS class and its label. */
export interface PasswordStrength {
  className: 'text-danger' | 'text-warning' | 'text-success';
  text: string;
}

/** A strength band with the score it covers up to (inclusive). */
export interface PasswordStrengthRange extends PasswordStrength {
  upperLimit: number;
}

/**
 * Meter bands in order: weak up to 0.5, medium up to 0.99, strong up to 1.
 *
 * Odoo 20 source: addons/auth_password_policy/static/src/password_meter.js:22-26
 * (`passwordStrengthParams`).
 */
export const PASSWORD_STRENGTH_RANGES: readonly PasswordStrengthRange[] = [
  { upperLimit: 0.5, className: 'text-danger', text: 'Weak' },
  { upperLimit: 0.99, className: 'text-warning', text: 'Medium' },
  { upperLimit: 1, className: 'text-success', text: 'Strong' },
];

/**
 * Picks the first band whose upper limit covers the score.
 *
 * Odoo 20 source: addons/auth_password_policy/static/src/password_meter.js:21-33
 * (`passwordStrengthParams`). A combined score is always in [0, 1]; for an
 * out-of-range value Odoo destructures the missing band and throws a
 * TypeError, while the port raises a RangeError with the value.
 */
export function classifyPasswordStrength(value: number): PasswordStrength {
  const range = PASSWORD_STRENGTH_RANGES.find(({ upperLimit }) => value <= upperLimit);
  if (!range) {
    throw new RangeError(`Password strength ${value} is outside the meter range [0, 1]`);
  }
  return { className: range.className, text: range.text };
}

/**
 * Title (tooltip) of the meter: the requirements or "no requirements", then a
 * hint on how to strengthen the password.
 *
 * Odoo 20 source: addons/auth_password_policy/static/src/password_meter.js:35-40
 * (`title`).
 */
export function passwordMeterTitle(required: PasswordPolicyLimits): string {
  const requirements = describePolicy(required) || 'no requirements';
  return `Required: ${requirements}\n\nHint: to increase password strength, increase length, use multiple words, and use non-letter characters.`;
}
