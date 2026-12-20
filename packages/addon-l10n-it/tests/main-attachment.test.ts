import { describe, expect, test } from 'bun:test';

import { IT_PKCS7_MIME, itForceMainAttachment } from '@odoo/addon-l10n-it';

describe('itForceMainAttachment (l10n_it account_move.py:9-12)', () => {
  test('a signed XML main attachment forces the update', () => {
    expect(IT_PKCS7_MIME).toBe('application/pkcs7-mime');
    expect(itForceMainAttachment('application/pkcs7-mime')).toBe(true);
    expect(itForceMainAttachment('application/pkcs7-mime', false)).toBe(true);
  });

  test('other mimetypes keep the caller value', () => {
    expect(itForceMainAttachment('application/pdf')).toBe(false);
    expect(itForceMainAttachment('application/pdf', true)).toBe(true);
    expect(itForceMainAttachment(null)).toBe(false);
    expect(itForceMainAttachment(undefined)).toBe(false);
  });
});
