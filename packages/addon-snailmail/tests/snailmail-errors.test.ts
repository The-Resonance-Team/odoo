import { describe, expect, test } from 'bun:test';

import { getSnailmailErrorMessage, getSnailmailFailureType } from '@odoo/addon-snailmail';

const CREDITS_URL = 'https://iap.example/credits';

// Source: odoo-old/addons/snailmail/models/snailmail_letter.py:340-371.
describe('getSnailmailErrorMessage', () => {
  test('interpolates the credit link in the credit and trial messages', () => {
    expect(getSnailmailErrorMessage('CREDIT_ERROR', CREDITS_URL)).toBe(
      `You don't have enough credits to perform this operation.<br>Please go to your <a href=${CREDITS_URL} target="new">iap account</a>.`,
    );
    expect(getSnailmailErrorMessage('TRIAL_ERROR', CREDITS_URL)).toBe(
      `You don't have an IAP account registered for this service.<br>Please go to <a href=${CREDITS_URL} target="new">iap.odoo.com</a> to claim your free credits.`,
    );
  });

  test('maps each handled error to its source message', () => {
    expect(getSnailmailErrorMessage('NO_PRICE_AVAILABLE', CREDITS_URL)).toBe(
      'The country of the partner is not covered by Snailmail.',
    );
    expect(getSnailmailErrorMessage('MISSING_REQUIRED_FIELDS', CREDITS_URL)).toBe(
      'One or more required fields are empty.',
    );
    expect(getSnailmailErrorMessage('FORMAT_ERROR', CREDITS_URL)).toBe(
      'The attachment of the letter could not be sent. Please check its content and contact the support if the problem persists.',
    );
    expect(getSnailmailErrorMessage('TOO_MANY_PAGES', CREDITS_URL)).toBe(
      'The document to be sent exceeds the maximum allowed limit of 8 pages.',
    );
  });

  test('unhandled codes fall through to the unknown error message', () => {
    const unknown = 'An unknown error happened. Please contact the support.';
    expect(getSnailmailErrorMessage('ATTACHMENT_ERROR', CREDITS_URL)).toBe(unknown);
    expect(getSnailmailErrorMessage('LETTER_UNDELIVERABLE', CREDITS_URL)).toBe(unknown);
    expect(getSnailmailErrorMessage('SOMETHING_ELSE', CREDITS_URL)).toBe(unknown);
    expect(getSnailmailErrorMessage('', CREDITS_URL)).toBe(unknown);
  });
});

describe('getSnailmailFailureType', () => {
  test('maps the handled errors', () => {
    expect(getSnailmailFailureType('CREDIT_ERROR')).toBe('sn_credit');
    expect(getSnailmailFailureType('TRIAL_ERROR')).toBe('sn_trial');
    expect(getSnailmailFailureType('NO_PRICE_AVAILABLE')).toBe('sn_price');
    expect(getSnailmailFailureType('MISSING_REQUIRED_FIELDS')).toBe('sn_fields');
    expect(getSnailmailFailureType('FORMAT_ERROR')).toBe('sn_format');
  });

  test('defaults to sn_error', () => {
    expect(getSnailmailFailureType('UNKNOWN_ERROR')).toBe('sn_error');
    expect(getSnailmailFailureType('ATTACHMENT_ERROR')).toBe('sn_error');
    expect(getSnailmailFailureType(null)).toBe('sn_error');
    expect(getSnailmailFailureType(undefined)).toBe('sn_error');
  });
});
