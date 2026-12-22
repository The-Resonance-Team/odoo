import { describe, expect, test } from 'bun:test';

import {
  P12_TO_TAX_XML_ID,
  chooseMappedTax,
  decimalSubtract,
  isFa3KsefXml,
  parseFa3BillXml,
  partnerVatCandidates,
  taxAmountFromP12,
  taxFallbackDomain,
  taxXmlIdFromP12,
} from '@odoo/addon-l10n-pl-edi';

import { BILL_XML, DISCOUNT_XML, NET_AND_GROSS_XML, ZERO_VALUE_XML } from './fixtures/ksef-xml';

// account_move.py:590-780; expected values from test_l10n_pl_edi.py:862-960.

describe('taxAmountFromP12 (account_move.py:605-612)', () => {
  test('named zero and exempt codes are 0', () => {
    for (const code of ['0 KR', '0 WDT', '0 EX', 'zw', 'oo', 'np I', 'np II']) {
      expect(taxAmountFromP12(code)).toBe(0);
    }
  });

  test('numeric codes are their percentage', () => {
    expect(taxAmountFromP12('23')).toBe(23);
    expect(taxAmountFromP12('8')).toBe(8);
    expect(taxAmountFromP12('5.5')).toBe(5.5);
  });

  test('anything Python float() rejects is undefined', () => {
    expect(taxAmountFromP12('bad')).toBeUndefined();
    expect(taxAmountFromP12('')).toBeUndefined();
    expect(taxAmountFromP12('23abc')).toBeUndefined();
  });
});

describe('parse_fa3_bill_xml (account_move.py:638-690)', () => {
  test('net unit prices are read as-is', () => {
    const data = parseFa3BillXml(NET_AND_GROSS_XML);
    expect(data.lines.map((line) => line.priceUnit)).toEqual([3.19, 5.0, 5.0]);
    expect(data.lines.map((line) => line.taxName)).toEqual(['23', '8', '5']);
    expect(data.lines[1]).toEqual({
      name: '[FOOD_0001] Chleb pszenny',
      uomName: 'szt.',
      quantity: 2.5,
      priceUnit: 5.0,
      taxName: '8',
    });
  });

  test('the gross unit price backs out the P_12 rate', () => {
    // line 3 of the fixture: P_9B 5.25, P_12 5 -> 5.25 * (1 - 5/105)
    expect(parseFa3BillXml(NET_AND_GROSS_XML).lines[2].priceUnit).toBe(5);
  });

  test('a line without unit prices is zero', () => {
    const data = parseFa3BillXml(ZERO_VALUE_XML);
    expect(data.lines[1]).toMatchObject({ name: '[ZERO] Transport', priceUnit: 0, taxName: 'zw' });
  });

  test('P_10 is subtracted exactly, as Decimal does', () => {
    expect(decimalSubtract(59.1, '17.73')).toBe(41.37);
    expect(decimalSubtract(169, '50.7')).toBe(118.3);
    expect(parseFa3BillXml(DISCOUNT_XML).lines.map((line) => line.priceUnit)).toEqual([
      41.37, 118.3,
    ]);
  });

  test('the vendor and header values come from Podmiot1 and Fa', () => {
    const data = parseFa3BillXml(BILL_XML);
    expect(data).toMatchObject({
      vendorNip: '7492091229',
      vendorName: 'HADRON FOR BUSINESS SP Z O O',
      vendorCountry: 'PL',
      invoiceDate: '2026-02-10',
      invoiceDateDue: '2026-02-10',
      invoiceNumber: 'FV/2026/00001-demo-test-005',
      currencyCode: 'PLN',
    });
    expect(data.lines.map((line) => line.priceUnit)).toEqual([3.19, 5, 5]);
  });

  test('a gross price with an uninterpretable rate raises the Odoo message', () => {
    const xml =
      '<Faktura><Podmiot1><DaneIdentyfikacyjne><NIP>1</NIP></DaneIdentyfikacyjne></Podmiot1>' +
      '<Fa><FaWiersz><P_9B>10</P_9B><P_12>bad</P_12></FaWiersz></Fa></Faktura>';
    expect(() => parseFa3BillXml(xml)).toThrow(
      "Tax corresponding to 'bad' required to derive the net unit price from gross price during KSeF import could not be interpreted.",
    );
  });

  test('a document without Fa or Podmiot1 is refused', () => {
    expect(() => parseFa3BillXml('<Faktura/>')).toThrow('Not an FA(3) document');
  });
});

describe('tax resolution decisions (account_move.py:592-636)', () => {
  test('the P_12 map is transcribed from the Odoo source', () => {
    expect(P12_TO_TAX_XML_ID).toEqual({
      '23': 'vz_kraj_23',
      '8': 'vz_kraj_8',
      '5': 'vz_kraj_5',
      '0 KR': 'vz_kraj_0',
      zw: 'vz_kraj_zw',
      oo: 'vz_stal',
      '0 WDT': 'vz_unia',
      'np II': 'vz_nabu',
      '0 EX': 'vz_imp_tow',
      'np I': 'vz_impu',
    });
    expect(taxXmlIdFromP12('0 WDT')).toBe('vz_unia');
    expect(taxXmlIdFromP12('unknown')).toBeUndefined();
  });

  test('the vendor is matched on the bare NIP and on PL + NIP', () => {
    expect(partnerVatCandidates('7492091229')).toEqual(['7492091229', 'PL7492091229']);
  });

  test('the fallback domain is a purchase percentage tax at the rate', () => {
    expect(taxFallbackDomain(23)).toEqual([
      ['type_tax_use', '=', 'purchase'],
      ['amount_type', '=', 'percent'],
      ['price_include', '=', false],
      ['amount', '=', 23],
    ]);
    expect(taxFallbackDomain(8, [['company_id', '=', 1]])).toContainEqual(['company_id', '=', 1]);
  });

  test('the first matching tax wins, through the fiscal position when it maps', () => {
    expect(chooseMappedTax([], null)).toBeNull();
    expect(chooseMappedTax([7, 8])).toBe(7);
    expect(chooseMappedTax([7, 8], [9, 10])).toBe(9);
    // a fiscal position that maps nothing falls back to the first match
    expect(chooseMappedTax([7, 8], [])).toBe(7);
  });

  test('the EDI decoder accepts FA(3) only', () => {
    expect(isFa3KsefXml('FA (3)')).toBe(true);
    expect(isFa3KsefXml('FA (2)')).toBe(false);
    expect(isFa3KsefXml(null)).toBe(false);
  });
});
