import { describe, expect, test } from 'bun:test';

import { US_TAX_REPORT } from '@odoo/addon-l10n-us-account';

describe('US_TAX_REPORT (tax_report.xml)', () => {
  test('transcribes the report header', () => {
    expect(US_TAX_REPORT).toMatchObject({
      xmlid: 'l10n_us_account.tax_report',
      name: 'Tax Report',
      rootReportRef: 'account.generic_tax_report',
      countryRef: 'base.us',
      availabilityCondition: 'country',
      sequence: 10,
    });
  });

  test('transcribes the two columns with the XML loader sequence', () => {
    expect(US_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'l10n_us_account.column_net',
        sequence: 20,
        name: 'Total Sales',
        expressionLabel: 'net',
        figureType: 'monetary',
      },
      {
        xmlid: 'l10n_us_account.column_tax',
        sequence: 30,
        name: 'Tax',
        expressionLabel: 'tax',
        figureType: 'monetary',
      },
    ]);
  });

  test('has no lines or expressions', () => {
    expect(US_TAX_REPORT.lines).toEqual([]);
    expect(US_TAX_REPORT.expressions).toEqual([]);
  });
});
