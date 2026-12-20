import { describe, expect, test } from 'bun:test';

import { bgFiscalPositionFor, bgFiscalPositionMatchRows } from '@odoo/addon-l10n-bg';
import type { FiscalPartnerInput } from '@odoo/pkg-tax/fiscal-position';

const ids = {
  companyId: 'company:bg',
  bgCountryId: 'country:BG',
  europeCountryGroupId: 'group:EU',
} as const;

const company = {
  countryId: 'country:BG',
  vat: 'BG123456789',
  parentIds: ['company:bg'],
  euCountryCodes: ['BG', 'FR', 'DE'],
} as const;

const partner = (overrides: Partial<FiscalPartnerInput> = {}): FiscalPartnerInput => ({
  countryId: null,
  stateId: null,
  zip: null,
  vat: null,
  countryGroupIds: [],
  manualFiscalPositionId: null,
  ...overrides,
});

const match = (billing: FiscalPartnerInput, delivery: FiscalPartnerInput | null = null) =>
  bgFiscalPositionFor(ids, { partner: billing, company, delivery });

describe('BG fiscal positions (account.fiscal.position-bg.csv)', () => {
  test('the four positions map onto the generic matching input', () => {
    expect(
      bgFiscalPositionMatchRows(ids).map((row) => [
        row.xmlid,
        row.sequence,
        row.countryId,
        row.countryGroupId,
        row.vatRequired,
        row.autoApply,
      ]),
    ).toEqual([
      ['fiscal_position_template_dom', 10, 'country:BG', null, false, true],
      ['fiscal_position_bg_private_eu', 30, null, 'group:EU', false, true],
      ['fiscal_position_template_in_eu', 20, null, 'group:EU', true, true],
      ['fiscal_position_template_out_eu', 40, null, null, false, true],
    ]);
  });

  test('a Bulgarian partner gets the domestic position', () => {
    expect(match(partner({ countryId: 'country:BG' }))).toBe('fiscal_position_template_dom');
    expect(match(partner({ countryId: 'country:BG', vat: 'BG999' }))).toBe(
      'fiscal_position_template_dom',
    );
  });

  test('an EU partner gets the B2B position only with a VAT number', () => {
    expect(
      match(partner({ countryId: 'country:FR', countryGroupIds: ['group:EU'], vat: 'FR123' })),
    ).toBe('fiscal_position_template_in_eu');
    expect(match(partner({ countryId: 'country:FR', countryGroupIds: ['group:EU'] }))).toBe(
      'fiscal_position_bg_private_eu',
    );
  });

  test('a non-EU partner falls through to the outside-EU position', () => {
    expect(match(partner({ countryId: 'country:US' }))).toBe('fiscal_position_template_out_eu');
  });

  test('a partner without a country matches nothing unless a position is manual', () => {
    expect(match(partner())).toBeNull();
    expect(match(partner({ manualFiscalPositionId: 'position:manual' }))).toBe('position:manual');
  });

  test('the delivery address replaces the billing address for matching', () => {
    const billing = partner({
      countryId: 'country:FR',
      countryGroupIds: ['group:EU'],
      vat: 'FR123',
    });
    expect(match(billing, partner({ countryId: 'country:US' }))).toBe(
      'fiscal_position_template_out_eu',
    );
  });
});
