import { describe, expect, test } from 'bun:test';

import { TOTP_ERROR_FALLBACKS, totpErrorMessage } from '../index';

// Odoo 20 source:
// odoo-old/addons/auth_totp_portal/static/src/interactions/totp_enable.js:171-176.

describe('totpErrorMessage', () => {
  test('an error without a message is shown as-is', () => {
    expect(totpErrorMessage({ toString: () => 'Boom' })).toBe('Boom');
  });

  test('an empty message also falls back to the error itself', () => {
    expect(totpErrorMessage({ message: '' })).toBe('[object Object]');
  });

  test('a string message lands on the verification fallback, as the source does', () => {
    expect(totpErrorMessage(new Error('network down'))).toBe(
      TOTP_ERROR_FALLBACKS.verificationFailed,
    );
  });

  test('a message object without data prefers its own message', () => {
    expect(totpErrorMessage({ message: { message: 'Wrong code' } })).toBe('Wrong code');
    expect(totpErrorMessage({ message: {} })).toBe(TOTP_ERROR_FALLBACKS.verificationFailed);
  });

  test('a message with data prefers data.message', () => {
    expect(totpErrorMessage({ message: { data: { message: 'Server exploded' } } })).toBe(
      'Server exploded',
    );
    expect(totpErrorMessage({ message: { data: {} } })).toBe(TOTP_ERROR_FALLBACKS.operationFailed);
  });

  test('the caller can pass translated fallbacks', () => {
    expect(totpErrorMessage({ message: {} }, { verificationFailed: 'Code invalide' })).toBe(
      'Code invalide',
    );
    expect(totpErrorMessage({ message: { data: {} } }, { operationFailed: 'Échec' })).toBe('Échec');
  });
});
