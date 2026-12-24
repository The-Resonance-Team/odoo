import { describe, expect, test } from 'bun:test';

import { shouldForceRedirectForTokenFlow } from '../index';

// Odoo 20 source: static/src/interactions/payment_form.js:18-24.
describe('shouldForceRedirectForTokenFlow', () => {
  test('Flutterwave with a redirect form forces the redirect flow', () => {
    expect(shouldForceRedirectForTokenFlow('flutterwave', { redirect_form_html: '<form/>' })).toBe(
      true,
    );
  });

  test('Flutterwave without a redirect form keeps the token flow', () => {
    expect(shouldForceRedirectForTokenFlow('flutterwave', {})).toBe(false);
    expect(shouldForceRedirectForTokenFlow('flutterwave', { redirect_form_html: '' })).toBe(false);
  });

  test('another provider keeps the token flow', () => {
    expect(shouldForceRedirectForTokenFlow('stripe', { redirect_form_html: '<form/>' })).toBe(
      false,
    );
  });
});
