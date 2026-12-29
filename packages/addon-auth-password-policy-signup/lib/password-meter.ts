// Pure ports of the public password meter of auth_password_policy_signup.
// Source: odoo-old/addons/auth_password_policy_signup/static/src/public/
//   components/password_meter/password_meter.js
//     PasswordMeter.setup :14-27
//   components/password_meter/password_meter.xml
//     the Meter t-if :4-7
// The DOM lookup (document.querySelector), the OWL component, the proxy state
// and the event listener stay with the caller. Meter, ConcretePolicy and
// recommendations are auth_password_policy code, which is not ported; only the
// policy configuration this addon constructs is expressed here.

export interface PasswordInput {
  /** The input element's value (or the event target's), possibly absent. */
  readonly value?: string | null;
  /** `inputEl.getAttribute("minlength")`: a string, or null when absent. */
  readonly minlengthAttribute?: string | null;
}

export interface PasswordMeterState {
  readonly password: string;
  readonly minlength: number;
  readonly hasMinlength: boolean;
}

/** The fields ConcretePolicy keeps, as plain data. */
export interface PasswordPolicyConfig {
  readonly minlength: number;
  readonly minwords: number;
  readonly minclasses: number;
}

export interface PasswordMeterSetup extends PasswordMeterState {
  readonly required: PasswordPolicyConfig;
}

/** `Number(inputEl.getAttribute("minlength"))`: '' and null become 0, junk NaN. */
export function parseMinlengthAttribute(attribute: string | null | undefined): number {
  return Number(attribute);
}

/** `!isNaN(minlength)`: the meter only renders when a minlength is known. */
export function hasMinlength(minlength: number): boolean {
  return !Number.isNaN(minlength);
}

/** `inputEl.value || ""`, also used for the input event's target value. */
export function passwordFromInput(value: string | null | undefined): string {
  return value || '';
}

/**
 * `new ConcretePolicy({ minlength })` defaults: each requirement falls back to
 * 0 (NaN and undefined included), so the policy only carries a minimum length.
 */
export function requiredPolicy(minlength: number | undefined): PasswordPolicyConfig {
  return { minlength: minlength || 0, minwords: 0, minclasses: 0 };
}

/** The template's `t-if="this.state.password and this.hasMinlength"`, as a boolean. */
export function meterVisible(password: string, hasMinlengthFlag: boolean): boolean {
  return Boolean(password && hasMinlengthFlag);
}

/** PasswordMeter.setup: the initial password, the parsed minlength and its flag. */
export function passwordMeterState(input: PasswordInput = {}): PasswordMeterState {
  const minlength = parseMinlengthAttribute(input.minlengthAttribute);
  return {
    password: passwordFromInput(input.value),
    minlength,
    hasMinlength: hasMinlength(minlength),
  };
}

/** PasswordMeter.setup: the state plus the required policy it constructs. */
export function passwordMeterSetup(input: PasswordInput = {}): PasswordMeterSetup {
  const state = passwordMeterState(input);
  return { ...state, required: requiredPolicy(state.minlength) };
}
