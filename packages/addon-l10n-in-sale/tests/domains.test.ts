// Odoo 20 source: l10n_in_sale/models/sale_order.py:10-11.
import { describe, expect, test } from 'bun:test';

import { resellerPartnerDomain } from '../index';

describe('resellerPartnerDomain (sale_order.py:10-11)', () => {
  test('partners with a VAT, of the order company or sharing no company', () => {
    expect(resellerPartnerDomain(3)).toEqual([
      ['has_vat', '=', true],
      '|',
      ['company_id', '=', false],
      ['company_id', '=', 3],
    ]);
  });
});
