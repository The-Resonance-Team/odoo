import { describe, expect, test } from 'bun:test';

import { consolidatedHeaderNodes } from '@odoo/addon-l10n-my-edi-pos';

const base = {
  documentName: 'CINV/2025/00001',
  now: new Date('2025-01-01T01:02:03Z'),
  exportCustomFormReference: '123456789',
  myrRounding: 0.01,
};

describe('consolidatedHeaderNodes (account_edi_xml_ubl_my.py:226-259)', () => {
  test('the header values in MYR, without exchange rate', () => {
    const node = consolidatedHeaderNodes({ ...base, currencyName: 'MYR', baseLines: [] });
    expect(node).toEqual({
      'cbc:UBLVersionID': null,
      'cbc:ID': { _text: 'CINV/2025/00001' },
      'cbc:IssueDate': { _text: '2025-01-01' },
      'cbc:IssueTime': { _text: '01:02:03Z' },
      'cbc:DueDate': null,
      'cbc:InvoiceTypeCode': { _text: '01', listVersionID: '1.1' },
      'cbc:DocumentCurrencyCode': { _text: 'MYR' },
      'cac:OrderReference': null,
      'cac:AdditionalDocumentReference': { 'cbc:ID': { _text: '123456789' } },
    });
  });

  test('a foreign currency adds the exchange rate from the base-line totals', () => {
    // Odoo test_consolidate_invoices_export_xml: company total 100, currency total 200, rate 0.5.
    const node = consolidatedHeaderNodes({
      ...base,
      currencyName: 'USD',
      baseLines: [
        { taxDetails: { rawTotalIncluded: 60, rawTotalIncludedCurrency: 120 } },
        { taxDetails: { rawTotalIncluded: 40, rawTotalIncludedCurrency: 80 } },
      ],
    });
    expect(node['cac:TaxExchangeRate']).toEqual({
      'cbc:SourceCurrencyCode': { _text: 'USD' },
      'cbc:TargetCurrencyCode': { _text: 'MYR' },
      'cbc:CalculationRate': { _text: 0.5 },
    });
  });

  test('the rate is rounded with the MYR precision', () => {
    const node = consolidatedHeaderNodes({
      ...base,
      currencyName: 'USD',
      baseLines: [{ taxDetails: { rawTotalIncluded: 100, rawTotalIncludedCurrency: 300 } }],
      myrRounding: 0.01,
    });
    expect(node['cac:TaxExchangeRate']?.['cbc:CalculationRate']._text).toBe(0.33);
  });

  test('a missing customs reference stays null', () => {
    const node = consolidatedHeaderNodes({
      ...base,
      exportCustomFormReference: null,
      currencyName: 'MYR',
      baseLines: [],
    });
    expect(node['cac:AdditionalDocumentReference']).toEqual({ 'cbc:ID': { _text: null } });
  });
});
