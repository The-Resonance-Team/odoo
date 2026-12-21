import { describe, expect, test } from 'bun:test';

import {
  NZ_ACTIVATED_CURRENCIES,
  NZ_V12_EXPRESSION_XMLID,
  NZ_V12_TEMPORARY_LABEL,
  nzV12PostMigrateLabel,
  nzV12PreMigrateLabel,
} from '@odoo/addon-l10n-nz';

// Expected values from odoo-old @67611077d3ee,
// addons/l10n_nz/data/res_currency_data.xml and migrations/1.2/*.py.
describe('NZ localization data', () => {
  test('the five activated currencies', () => {
    expect(NZ_ACTIVATED_CURRENCIES).toEqual(['NZD', 'AUD', 'JPY', 'INR', 'GBP']);
  });

  test('v1.2 label migration round-trips on the box 13 expression', () => {
    const expression = { xmlid: NZ_V12_EXPRESSION_XMLID, label: 'balance' };
    const temporary = nzV12PreMigrateLabel(expression);
    expect(temporary).toBe(NZ_V12_TEMPORARY_LABEL);
    expect(nzV12PostMigrateLabel({ ...expression, label: temporary })).toBe('balance');
  });

  test('other expressions and other labels are untouched', () => {
    expect(nzV12PreMigrateLabel({ xmlid: 'tax_report_box5_tag', label: 'balance' })).toBe(
      'balance',
    );
    expect(nzV12PreMigrateLabel({ xmlid: NZ_V12_EXPRESSION_XMLID, label: 'other' })).toBe('other');
    expect(
      nzV12PostMigrateLabel({ xmlid: 'tax_report_box5_tag', label: NZ_V12_TEMPORARY_LABEL }),
    ).toBe(NZ_V12_TEMPORARY_LABEL);
    expect(nzV12PostMigrateLabel({ xmlid: NZ_V12_EXPRESSION_XMLID, label: 'balance' })).toBe(
      'balance',
    );
  });
});
