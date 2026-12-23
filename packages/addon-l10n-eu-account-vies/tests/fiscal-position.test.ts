import { describe, expect, test } from 'bun:test';

import {
  companyDomain,
  hasForeignFiscalPositionDomain,
  HAS_FOREIGN_FISCAL_POSITION_LIMIT,
} from '@odoo/addon-l10n-eu-account-vies';

// Source: l10n_eu_account_vies/models/res_country.py (Odoo 20 @ 67611077d3ee)
// and odoo/orm/models.py:3339-3349 for _check_company_domain.

describe('_compute_has_foreign_fiscal_position (res_country.py:9-17)', () => {
  test('the search is company-scoped, foreign-VAT only and country exact', () => {
    expect(hasForeignFiscalPositionDomain(7, 20)).toEqual([
      ['company_id', 'in', [7, false]],
      ['foreign_vat', '!=', false],
      ['country_id', '=', 20],
    ]);
    expect(HAS_FOREIGN_FISCAL_POSITION_LIMIT).toBe(1);
  });

  test('without a company the domain matches records with no company', () => {
    expect(companyDomain(null)).toEqual([['company_id', '=', false]]);
  });

  test('company ids keep their value', () => {
    expect(companyDomain(7)).toEqual([['company_id', 'in', [7, false]]]);
    expect(companyDomain(7n)).toEqual([['company_id', 'in', [7n, false]]]);
  });
});
