import { describe, expect, test } from 'bun:test';

import {
  getAeBaseLineRecord,
  getAeCollapsedBaseLineGroupingKey,
  getAeCommodityClassificationNodes,
  getAeLegalMonetaryTotalNode,
  getAeLineClassificationKey,
  getAeLineIdNode,
  getAeLineItemNameDescriptionNode,
  getAeLinePriceExtensionNode,
  getAeLinePriceNode,
} from '@odoo/addon-l10n-ae-ubl-pint';

// Ported from odoo-old/addons/l10n_ae_ubl_pint/models/account_edi_xml_pint_ae.py
// (Odoo 20 @ 67611077d3ee).

describe('item name and description (account_edi_xml_pint_ae.py:567-576)', () => {
  test('a missing description falls back to the name', () => {
    expect(getAeLineItemNameDescriptionNode({ 'cbc:Name': { _text: 'product_a' } })).toEqual({
      'cbc:Name': { _text: 'product_a' },
      'cbc:Description': { _text: 'product_a' },
    });
  });

  test('an existing description is kept', () => {
    expect(
      getAeLineItemNameDescriptionNode({
        'cbc:Name': { _text: 'product_a' },
        'cbc:Description': { _text: 'Line label' },
      })['cbc:Description'],
    ).toEqual({ _text: 'Line label' });
  });
});

describe('line price (account_edi_xml_pint_ae.py:584-610)', () => {
  test('base quantity, zero allowance and gross base amount', () => {
    // standard_tax_invoice.xml: <cbc:BaseQuantity unitCode="C62">1</cbc:BaseQuantity>.
    expect(
      getAeLinePriceNode(
        { 'cbc:PriceAmount': { _text: '1000.00', currencyID: 'AED' } },
        { currencyName: 'AED', decimalPlaces: 2, uneceCode: 'C62' },
      ),
    ).toEqual({
      'cbc:PriceAmount': { _text: '1000.00', currencyID: 'AED' },
      'cbc:BaseQuantity': { _text: 1, unitCode: 'C62' },
      'cac:AllowanceCharge': {
        'cbc:ChargeIndicator': { _text: 'false' },
        'cbc:Amount': { _text: '0.00', currencyID: 'AED' },
        'cbc:BaseAmount': { _text: '1000.00', currencyID: 'AED' },
      },
    });
  });

  test('a 3-decimal currency formats the zero allowance with 3', () => {
    expect(
      getAeLinePriceNode(
        { 'cbc:PriceAmount': { _text: '1.000', currencyID: 'BHD' } },
        { currencyName: 'BHD', decimalPlaces: 3, uneceCode: 'C62' },
      )['cac:AllowanceCharge'],
    ).toMatchObject({ 'cbc:Amount': { _text: '0.000' } });
  });
});

describe('line id (account_edi_xml_pint_ae.py:612-620)', () => {
  test('the journal item id is written', () => {
    expect(getAeLineIdNode({ 'cbc:Note': { _text: 'x' } }, 42)).toEqual({
      'cbc:Note': { _text: 'x' },
      'cbc:ID': { _text: 42 },
    });
  });

  test('no record keeps the parent id', () => {
    expect(getAeLineIdNode({ 'cbc:ID': { _text: 1 } }, null)).toEqual({
      'cbc:ID': { _text: 1 },
    });
  });
});

describe('legal monetary total (account_edi_xml_pint_ae.py:622-635)', () => {
  test('the full amount due plus the payable rounding, no prepaid amount', () => {
    expect(
      getAeLegalMonetaryTotalNode(
        {
          'cbc:TaxInclusiveAmount': { _text: 1050 },
          'cbc:PayableRoundingAmount': { _text: 0.5 },
          'cbc:PayableAmount': { _text: 1000, currencyID: 'AED' },
        },
        2,
      ),
    ).toEqual({
      'cbc:TaxInclusiveAmount': { _text: 1050 },
      'cbc:PayableRoundingAmount': { _text: 0.5 },
      'cbc:PayableAmount': { _text: '1050.50', currencyID: 'AED' },
      'cbc:PrepaidAmount': null,
    });
  });

  test('no rounding amount adds zero', () => {
    expect(
      getAeLegalMonetaryTotalNode(
        { 'cbc:TaxInclusiveAmount': { _text: 1000 }, 'cbc:PayableAmount': {} },
        2,
      )['cbc:PayableAmount'],
    ).toEqual({ _text: '1000.00' });
  });
});

describe('line price extension (account_edi_xml_pint_ae.py:647-678)', () => {
  const base = { 'cbc:LineExtensionAmount': { _text: '1000.00' } };

  test('BTAE-10 is the amount with VAT and BTAE-08 its VAT', () => {
    // standard_tax_invoice.xml:151-156.
    expect(
      getAeLinePriceExtensionNode(base, {
        currencyName: 'AED',
        decimalPlaces: 2,
        totalExcluded: 1000,
        taxAmount: 50,
        taxCategoryCodes: ['S'],
      }),
    ).toEqual({
      'cbc:LineExtensionAmount': { _text: '1000.00' },
      'cac:ItemPriceExtension': {
        'cbc:Amount': { _text: '1050.00', currencyID: 'AED' },
        'cac:TaxTotal': { 'cbc:TaxAmount': { _text: '50.00', currencyID: 'AED' } },
      },
    });
  });

  test('an exempt line has no BTAE-08 (ibr-163-ae)', () => {
    expect(
      getAeLinePriceExtensionNode(base, {
        currencyName: 'AED',
        decimalPlaces: 2,
        totalExcluded: 1000,
        taxAmount: 0,
        taxCategoryCodes: ['E'],
      })['cac:ItemPriceExtension'],
    ).toEqual({ 'cbc:Amount': { _text: '1000.00', currencyID: 'AED' } });
  });
});

describe('commodity classification (account_edi_xml_pint_ae.py:730-751)', () => {
  test('no item type leaves the nodes alone', () => {
    expect(getAeCommodityClassificationNodes([{ existing: {} }], {})).toEqual({
      nodes: [{ existing: {} }],
    });
  });

  test('goods carry the item type and HS code', () => {
    expect(
      getAeCommodityClassificationNodes([], {
        itemType: 'G',
        hsCode: '7214',
      }),
    ).toEqual({
      nodes: [
        { 'cbc:CommodityCode': { _text: 'G' } },
        { 'cbc:ItemClassificationCode': { _text: '7214', listID: 'HS' } },
      ],
    });
  });

  test('services carry the item type and service accounting code', () => {
    expect(
      getAeCommodityClassificationNodes([], {
        itemType: 'S',
        serviceAccountingCode: '998596',
      }),
    ).toEqual({
      nodes: [{ 'cbc:CommodityCode': { _text: 'S' } }],
      additionalItemIdentification: { 'cbc:ID': { _text: '998596', schemeID: 'SAC' } },
    });
  });

  test('both carry both, with the goods type as NatureCode', () => {
    expect(
      getAeCommodityClassificationNodes([], {
        itemType: 'B',
        goodsServiceType: 'DL8.48.8.2',
        hsCode: '8517',
        serviceAccountingCode: '998311',
      }),
    ).toEqual({
      nodes: [
        {
          'cbc:CommodityCode': { _text: 'B' },
          'cbc:NatureCode': { _text: 'DL8.48.8.2' },
        },
        { 'cbc:ItemClassificationCode': { _text: '8517', listID: 'HS' } },
      ],
      additionalItemIdentification: { 'cbc:ID': { _text: '998311', schemeID: 'SAC' } },
    });
  });
});

describe('base line record (account_edi_xml_pint_ae.py:753-761)', () => {
  test('a collapsed base line unwraps to its first journal item', () => {
    expect(getAeBaseLineRecord({ record: { record: { id: 7 } } })).toEqual({ id: 7 });
  });

  test('a plain base line returns its record', () => {
    expect(getAeBaseLineRecord({ record: { id: 3 } })).toEqual({ id: 3 });
    expect(getAeBaseLineRecord(null)).toBeNull();
    expect(getAeBaseLineRecord({})).toBeNull();
  });
});

describe('classification key and collapsed grouping (account_edi_xml_pint_ae.py:763-783)', () => {
  test('the key holds the four classification values', () => {
    expect(
      getAeLineClassificationKey({
        itemType: 'G',
        goodsServiceType: null,
        hsCode: '7214',
        serviceAccountingCode: null,
      }),
    ).toEqual(['G', '', '7214', '']);
  });

  test('the collapsed grouping key adds the classification', () => {
    expect(
      getAeCollapsedBaseLineGroupingKey(
        { tax_category_code: 'S' },
        { itemType: 'S', serviceAccountingCode: '998596' },
      ),
    ).toEqual({
      tax_category_code: 'S',
      l10n_ae_classification: ['S', '', '', '998596'],
    });
  });
});
