// Pure login screen helpers: masked PIN editing, button label and backend
// access decision.
// Source: odoo-old/addons/pos_hr/static/src/app/screens/login_screen/login_screen.js.

import type { Id } from './types';

export interface MaskedPinInput {
  readonly pin: string;
  readonly inputValueLength: number;
  readonly data: string | null | undefined;
}

export interface MaskedPinResult {
  readonly pin: string;
  readonly maskedValue: string;
}

/**
 * LoginScreen.maskedInput (login_screen.js:87-95): a shorter input length
 * truncates the stored PIN (backspace), otherwise the typed data is appended;
 * the visible value is one bullet per stored digit.
 */
export function applyMaskedPinInput(input: MaskedPinInput): MaskedPinResult {
  const pin = input.pin || '';
  const nextPin =
    input.inputValueLength < pin.length
      ? pin.slice(0, input.inputValueLength)
      : pin + (input.data || '');
  return { pin: nextPin, maskedValue: '\u2022'.repeat(nextPin.length) };
}

/** LoginScreen.backBtnName (login_screen.js:84-86). */
export function loginBackButtonName(
  login: boolean,
  modulePosHr: boolean,
  parentName: string,
  discardLabel = 'Discard',
): string {
  return login && modulePosHr ? discardLabel : parentName;
}

/**
 * LoginScreen.clickBack (login_screen.js:59-83): proceeding to the backend is
 * allowed only for the employee linked to the logged-in user.
 */
export function canProceedToBackend(
  employee: { readonly userId?: Id | null } | null | undefined,
  posUserId: Id,
): boolean {
  return Boolean(employee && employee.userId === posUserId);
}
