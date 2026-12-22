import { describe, expect, test } from 'bun:test';

import {
  addHrExtensionNode,
  hrKpdClassificationCode,
  hrLineItemTaxCategoryNode,
  hrTaxCategoryGroupingKey,
  hrTaxCategoryNode,
  type HrTaxRef,
} from '@odoo/addon-l10n-hr-edi';

const context = {
  customer: { countryCode: 'HR' },
  supplier: { countryCode: 'HR', hasVat: true },
};

function tax(overrides: Partial<HrTaxRef> = {}): HrTaxRef {
  return {
    amountType: 'percent',
    amount: 25,
    taxExigibility: 'on_invoice',
    ...overrides,
  };
}

describe('HR tax category grouping key', () => {
  test('a zero tax with an HR category uses the HR UNTDID code and description', () => {
    const key = hrTaxCategoryGroupingKey(
      {},
      {
        tax: tax({
          amount: 0,
          l10nHrTaxCategory: { codeUntdid: 'K', name: 'HR:K', description: 'Exempt reason' },
        }),
      },
      context,
    );
    expect(key?.taxCategoryCode).toBe('K');
    expect(key?.taxExemptionReason).toBe('Exempt reason');
    expect(key?.hrCategoryName).toBe('HR:K');
    expect(key?.invoiceLegalNotesStr).toBeNull();
  });

  test('an explicit UBL tax-extension reason is not overridden', () => {
    const key = hrTaxCategoryGroupingKey(
      {},
      {
        tax: tax({
          amount: 0,
          l10nHrTaxCategory: { codeUntdid: 'K', name: 'HR:K', description: 'Exempt reason' },
          hasUblCiiTaxExemptionReasonCodeField: true,
          ublCiiTaxExemptionReasonCode: 'VATEX-EU-143',
        }),
      },
      context,
    );
    expect(key?.taxCategoryCode).toBe('K');
    expect(key?.taxExemptionReason).not.toBe('Exempt reason');
  });

  test('a non-zero tax keeps the base category code', () => {
    const key = hrTaxCategoryGroupingKey(
      {},
      { tax: tax({ amount: 25, l10nHrTaxCategory: { codeUntdid: 'K', name: 'HR:K' } }) },
      context,
    );
    expect(key?.taxCategoryCode).toBe('S');
  });

  test('cash-basis taxes carry the legal note, defaulting to the Croatian one', () => {
    expect(
      hrTaxCategoryGroupingKey({}, { tax: tax({ taxExigibility: 'on_payment' }) }, context)
        ?.invoiceLegalNotesStr,
    ).toBe('Obračun po naplaćenoj naknadi');
    expect(
      hrTaxCategoryGroupingKey(
        {},
        {
          tax: tax({
            taxExigibility: 'on_payment',
            invoiceLegalNotesPlaintext: 'Obračun po naplaćenoj naknadi 2',
          }),
        },
        context,
      )?.invoiceLegalNotesStr,
    ).toBe('Obračun po naplaćenoj naknadi 2');
  });

  test('without tax data there is no key', () => {
    expect(hrTaxCategoryGroupingKey({}, null, context)).toBeUndefined();
  });
});

describe('HR tax category nodes', () => {
  const base = {
    'cbc:ID': { _text: 'S' },
    'cbc:Name': { _text: null },
    'cbc:Percent': { _text: 25 },
    'cbc:TaxExemptionReasonCode': { _text: null },
    'cbc:TaxExemptionReason': { _text: null },
    'cac:TaxScheme': { 'cbc:ID': { _text: 'VAT' } },
  };

  test('the subtotal category gains the name and cash-basis note', () => {
    const node = hrTaxCategoryNode(base, {
      hrCategoryName: 'HR:25',
      invoiceLegalNotesStr: 'note',
    });
    expect(node['cbc:Name']).toEqual({ _text: 'HR:25' });
    expect(node['hrextac:HRObracunPDVPoNaplati']).toEqual({ _text: 'note' });
    expect(node['cbc:ID']).toEqual({ _text: 'S' });
  });

  test('the line category gains the name and exemption fields', () => {
    const node = hrLineItemTaxCategoryNode(base, {
      hrCategoryName: 'HR:K',
      taxExemptionReasonCode: 'K',
      taxExemptionReason: 'Exempt',
    });
    expect(node['cbc:Name']).toEqual({ _text: 'HR:K' });
    expect(node['cbc:TaxExemptionReasonCode']).toEqual({ _text: 'K' });
    expect(node['cbc:TaxExemptionReason']).toEqual({ _text: 'Exempt' });
  });
});

describe('HR KPD classification', () => {
  test('the code is set only when the record has the KPD field', () => {
    expect(
      hrKpdClassificationCode({ hasKpdCategoryField: true, kpdCategoryCode: '01.11.11' }),
    ).toBe('01.11.11');
    expect(hrKpdClassificationCode({ hasKpdCategoryField: false })).toBeUndefined();
    expect(hrKpdClassificationCode(null)).toBeUndefined();
  });
});

describe('HR extension node', () => {
  function document(): Record<string, any> {
    return {
      'cac:TaxTotal': [
        {
          'cbc:TaxAmount': { _text: '25.00', currencyID: 'EUR' },
          'cac:TaxSubtotal': [
            {
              'cbc:TaxableAmount': { _text: '100.00', currencyID: 'EUR' },
              'cbc:TaxAmount': { _text: '25.00', currencyID: 'EUR' },
              'cac:TaxCategory': [
                {
                  'cbc:ID': { _text: 'S' },
                  'cbc:Name': { _text: 'HR:25' },
                  'cbc:Percent': { _text: 25 },
                  'cbc:TaxExemptionReasonCode': { _text: null },
                  'cbc:TaxExemptionReason': { _text: null },
                  'cac:TaxScheme': { 'cbc:ID': { _text: 'VAT' } },
                  'hrextac:HRObracunPDVPoNaplati': { _text: 'note' },
                },
              ],
            },
          ],
        },
      ],
      'cac:LegalMonetaryTotal': {
        'cbc:TaxExclusiveAmount': { _text: '100.00', currencyID: 'EUR' },
      },
    };
  }

  test('moves the HR fields into the extension and trims the subtotal', () => {
    const doc = document();
    const result = addHrExtensionNode(doc as any);
    expect(result).toBe(doc as any);

    const category = doc['cac:TaxTotal'][0]['cac:TaxSubtotal'][0]['cac:TaxCategory'][0];
    expect(category['cbc:Name']).toBeUndefined();
    expect(category['hrextac:HRObracunPDVPoNaplati']).toBeUndefined();

    const data =
      doc['ext:UBLExtensions']['ext:UBLExtension']['ext:ExtensionContent']['hrextac:HRFISK20Data'];
    expect(data['hrextac:HRObracunPDVPoNaplati']).toEqual({ _text: 'note' });
    const hrTotal = data['hrextac:HRTaxTotal'][0];
    expect(hrTotal['cbc:TaxAmount']).toEqual({ _text: '25.00', currencyID: 'EUR' });
    const hrCategory = hrTotal['hrextac:HRTaxSubtotal'][0]['hrextac:HRTaxCategory'][0];
    expect(hrCategory['hrextac:HRTaxScheme']).toEqual({ 'cbc:ID': { _text: 'VAT' } });
    expect(data['hrextac:HRLegalMonetaryTotal']['hrextac:OutOfScopeOfVATAmount']).toEqual({
      currencyID: 'EUR',
      _text: '0.00',
    });
  });

  test('the HR:POVNAK category reports the OTH tax scheme', () => {
    const doc = document();
    doc['cac:TaxTotal'][0]['cac:TaxSubtotal'][0]['cac:TaxCategory'][0]['cbc:Name'] = {
      _text: 'HR:POVNAK',
    };
    addHrExtensionNode(doc as any);
    const data =
      doc['ext:UBLExtensions']['ext:UBLExtension']['ext:ExtensionContent']['hrextac:HRFISK20Data'];
    expect(
      data['hrextac:HRTaxTotal'][0]['hrextac:HRTaxSubtotal'][0]['hrextac:HRTaxCategory'][0][
        'hrextac:HRTaxScheme'
      ],
    ).toEqual({ _text: 'OTH' });
  });

  test('the cash-basis value is document-wide and keeps the first node', () => {
    const doc = document();
    const categories = doc['cac:TaxTotal'][0]['cac:TaxSubtotal'][0]['cac:TaxCategory'];
    categories[0]['hrextac:HRObracunPDVPoNaplati'] = { _text: null };
    categories.push({
      ...categories[0],
      'cbc:ID': { _text: 'Z' },
      'hrextac:HRObracunPDVPoNaplati': { _text: 'second note' },
    });
    addHrExtensionNode(doc as any);
    const data =
      doc['ext:UBLExtensions']['ext:UBLExtension']['ext:ExtensionContent']['hrextac:HRFISK20Data'];
    // Odoo's cash_basis_line = cash_basis_line or flag: a non-empty dict wins.
    expect(data['hrextac:HRObracunPDVPoNaplati']).toEqual({ _text: null });
  });
});
