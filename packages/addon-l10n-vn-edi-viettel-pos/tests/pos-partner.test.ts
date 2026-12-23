import { describe, expect, test } from 'bun:test';

import {
  posPartnerDomain,
  walkInCustomerUnlinkError,
  type PosDomainOr,
} from '@odoo/addon-l10n-vn-edi-viettel-pos';

// Ported from odoo-old/addons/l10n_vn_edi_viettel_pos/models/res_partner.py
// (Odoo 20 @ 67611077d3ee).

describe('walkInCustomerUnlinkError (res_partner.py:11-22)', () => {
  const message =
    'Deleting the partner Walk-in Customer is not allowed because it is required by the Vietnam point of sale.';

  test('refuses to delete the walk-in customer', () => {
    expect(
      walkInCustomerUnlinkError({
        walkInCustomerId: 42,
        partnerIds: [7, 42],
        walkInCustomerDisplayName: 'Walk-in Customer',
      }),
    ).toBe(message);
  });

  test('allows deleting other partners', () => {
    expect(
      walkInCustomerUnlinkError({
        walkInCustomerId: 42,
        partnerIds: [7],
        walkInCustomerDisplayName: 'Walk-in Customer',
      }),
    ).toBeNull();
  });

  test('allows anything when the walk-in customer does not exist', () => {
    expect(
      walkInCustomerUnlinkError({
        walkInCustomerId: null,
        partnerIds: [42],
        walkInCustomerDisplayName: 'Walk-in Customer',
      }),
    ).toBeNull();
  });
});

describe('posPartnerDomain (res_partner.py:24-31)', () => {
  const base = [['active', '=', true]] as const;

  test('ORs the walk-in customer into the base domain in Vietnam', () => {
    expect(
      posPartnerDomain({ domain: [...base], countryCode: 'VN', walkInCustomerId: 42 }),
    ).toEqual<PosDomainOr>({
      op: 'or',
      operands: [base, ['id', '=', 42]],
    });
  });

  test('returns the base domain unchanged outside Vietnam', () => {
    expect(
      posPartnerDomain({ domain: [...base], countryCode: 'FR', walkInCustomerId: 42 }),
    ).toEqual(base);
  });

  test('keeps an empty (TRUE) base domain inside the OR tree', () => {
    expect(posPartnerDomain({ domain: [], countryCode: 'VN', walkInCustomerId: 42 })).toEqual({
      op: 'or',
      operands: [[], ['id', '=', 42]],
    });
  });
});
