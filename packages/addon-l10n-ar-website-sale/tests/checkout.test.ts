import { describe, expect, test } from 'bun:test';

import { arcaResponsibilityClass, showArcaResponsibility } from '@odoo/addon-l10n-ar-website-sale';

// Source: odoo-old/addons/l10n_ar/views/portal_address_templates.xml:4-32,
// exercised by l10n_ar_website_sale/tests/test_l10n_ar_website_sale.py:156-193.

describe('showArcaResponsibility (portal_address_templates.xml:7)', () => {
  test('shown on a billing address of an Argentine fiscal company (test file:174-175)', () => {
    expect(showArcaResponsibility({ isUsedAsBilling: true, fiscalCountryCode: 'AR' })).toBe(true);
  });

  test('hidden for a shipping address', () => {
    expect(showArcaResponsibility({ isUsedAsBilling: false, fiscalCountryCode: 'AR' })).toBe(false);
  });

  test('hidden outside an Argentine fiscal country', () => {
    expect(showArcaResponsibility({ isUsedAsBilling: true, fiscalCountryCode: 'UY' })).toBe(false);
    expect(showArcaResponsibility({ isUsedAsBilling: true, fiscalCountryCode: null })).toBe(false);
  });
});

describe('arcaResponsibilityClass (:16-19)', () => {
  test('a normal select when commercial fields are editable', () => {
    expect(arcaResponsibilityClass(true)).toBe('form-select');
  });

  test('non-interactive and faded otherwise', () => {
    expect(arcaResponsibilityClass(false)).toBe('pe-none opacity-50 form-select');
  });
});
