// Ported from addons/account/tests/test_fiscal_position.py: test_30_fp_delivery_address (cases 1 to 6),
// plus the delivery and manual position rules of `_get_fiscal_position` (account/models/partner.py:261-291).
import { describe, expect, test } from 'bun:test';

import { getFiscalPosition } from '@odoo/pkg-tax/fiscal-position';

import { BE_VAT, company, EU, fpos, partner, partnerIn } from './fiscal-position-fixtures';

describe('test_30_fp_delivery_address', () => {
  const groups = { EU };
  const positions = [
    fpos('be_nat', 10, { countryId: 'BE', vatRequired: true }),
    fpos('eu_intra', 20, { countryGroupId: 'EU', vatRequired: true }),
    fpos('eu_priv', 30, { countryGroupId: 'EU' }),
    fpos('eu_extra', 40),
  ];
  const be = company({ countryId: 'BE', vat: BE_VAT });
  const beVat = partnerIn(groups, { countryId: 'BE', vat: BE_VAT });
  const nlVat = partnerIn(groups, { countryId: 'NL', vat: 'NL123456782B90' });
  const nlNoVat = partnerIn(groups, { countryId: 'NL' });
  const usNoVat = partnerIn(groups, { countryId: 'US' });

  test.each([
    ['1: BE/BE billing, NL/NL delivery', beVat, nlVat, 'be_nat'],
    ['2: NL/NL billing, BE/BE delivery', nlVat, beVat, 'be_nat'],
    ['3: BE/BE billing, none/NL delivery', beVat, nlNoVat, 'be_nat'],
    ['4: NL/NL billing and delivery', nlVat, nlVat, 'eu_intra'],
    ['5: none/NL billing and delivery', nlNoVat, nlNoVat, 'eu_priv'],
    ['6: none/US billing and delivery', usNoVat, usNoVat, 'eu_extra'],
  ])('case %s', (_, billing, delivery, expected) => {
    expect(getFiscalPosition(positions, billing, be, delivery)).toBe(expected);
  });
});

describe('delivery address and manual positions', () => {
  const positions = [fpos('domestic', 10, { countryId: 'BE' }), fpos('export', 20)];
  const be = company({ countryId: 'BE', vat: BE_VAT });

  test('billing Domestic and delivery Export returns Export', () => {
    expect(
      getFiscalPosition(positions, partner({ countryId: 'BE' }), be, partner({ countryId: 'US' })),
    ).toBe('export');
  });

  test('same EU vat prefix and same country as the company: the billing partner is matched', () => {
    const billing = partner({ countryId: 'BE', vat: 'BE0123456749' });
    expect(getFiscalPosition(positions, billing, be, partner({ countryId: 'US' }))).toBe(
      'domestic',
    );
  });

  test('a prefix outside the EU codes (EL, lowercase) does not override the delivery', () => {
    const greek = company({ countryId: 'GR', vat: 'EL123456789' });
    const billing = partner({ countryId: 'GR', vat: 'EL999999999' });
    const grPositions = [fpos('domestic', 10, { countryId: 'GR' }), fpos('export', 20)];
    expect(getFiscalPosition(grPositions, billing, greek, partner({ countryId: 'US' }))).toBe(
      'export',
    );
    const lower = partner({ countryId: 'BE', vat: 'be0123456749' });
    expect(getFiscalPosition(positions, lower, be, partner({ countryId: 'US' }))).toBe('export');
  });

  test('the delivery manual position wins over the billing one', () => {
    const billing = partner({ countryId: 'BE', manualFiscalPositionId: 'y' });
    const delivery = partner({ countryId: 'US', manualFiscalPositionId: 'x' });
    expect(getFiscalPosition(positions, billing, be, delivery)).toBe('x');
    expect(getFiscalPosition(positions, billing, be, partner({ countryId: 'US' }))).toBe('y');
  });

  test('a manual position is returned even when not a candidate and before the country check', () => {
    const delivery = partner({ countryId: 'US', manualFiscalPositionId: 'not_auto_apply' });
    expect(getFiscalPosition(positions, partner({ countryId: 'BE' }), be, delivery)).toBe(
      'not_auto_apply',
    );
    expect(getFiscalPosition(positions, partner({ manualFiscalPositionId: 'm' }), be)).toBe('m');
  });

  test('no partner, or a billing partner without country, gives no position', () => {
    expect(getFiscalPosition(positions, null, be)).toBeNull();
    expect(getFiscalPosition(positions, partner(), be, partner({ countryId: 'BE' }))).toBeNull();
  });

  test('positions that are not auto-apply are skipped', () => {
    const manualOnly = [
      fpos('domestic', 10, { countryId: 'BE', autoApply: false }),
      fpos('export', 20),
    ];
    expect(getFiscalPosition(manualOnly, partner({ countryId: 'BE' }), be)).toBe('export');
  });
});
