import { describe, expect, test } from 'bun:test';

import { bhReceiptConditions, bhReceiptTitleFlags } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_bh_pos
//   receipt/pos_order_receipt.py:7-12 order_receipt_generate_data
//   receipt/pos_order_receipt.xml:5-12 title flags
//   static/src/overrides/utils/printer/generate_printer_data.js:8-17
// The non-Bahrain fallback comes from
//   odoo-old/addons/l10n_gcc_pos/receipt/pos_order_receipt.xml:18-19

describe('bhReceiptConditions', () => {
  test('a Bahrain company with a partner VAT number', () => {
    expect(
      bhReceiptConditions({
        companyCountryCode: 'BH',
        commercialPartnerVat: 'BH123456789',
      }),
    ).toEqual({ code_bh: true, l10n_bh_partner_has_vat: true });
  });

  test('a Bahrain company without a partner VAT number', () => {
    for (const vat of ['', undefined, null]) {
      expect(bhReceiptConditions({ companyCountryCode: 'BH', commercialPartnerVat: vat })).toEqual({
        code_bh: true,
        l10n_bh_partner_has_vat: false,
      });
    }
  });

  test('another company gets no conditions, even with a partner VAT number', () => {
    expect(
      bhReceiptConditions({
        companyCountryCode: 'SA',
        commercialPartnerVat: 'SA123456789',
      }),
    ).toEqual({});
    expect(
      bhReceiptConditions({ companyCountryCode: undefined, commercialPartnerVat: 'X' }),
    ).toEqual({});
  });
});

describe('bhReceiptTitleFlags', () => {
  const confirmedOrder = 'paid';

  test('a confirmed order of a Bahraini company with VAT and a VAT partner shows the tax invoice', () => {
    expect(
      bhReceiptTitleFlags({
        conditions: { code_bh: true, l10n_bh_partner_has_vat: true },
        companyVat: 'BH123456789',
        orderState: confirmedOrder,
      }),
    ).toEqual({ showTitle: true, showSimplifiedTitle: false });
  });

  test('a partner without VAT shows the simplified title', () => {
    expect(
      bhReceiptTitleFlags({
        conditions: { code_bh: true, l10n_bh_partner_has_vat: false },
        companyVat: 'BH123456789',
        orderState: confirmedOrder,
      }),
    ).toEqual({ showTitle: true, showSimplifiedTitle: true });
  });

  test('a draft order shows no title even for Bahrain', () => {
    expect(
      bhReceiptTitleFlags({
        conditions: { code_bh: true, l10n_bh_partner_has_vat: false },
        companyVat: 'BH123456789',
        orderState: 'draft',
      }),
    ).toEqual({ showTitle: false, showSimplifiedTitle: true });
  });

  test('a missing state counts as not draft, like None != draft', () => {
    expect(
      bhReceiptTitleFlags({
        conditions: { code_bh: true, l10n_bh_partner_has_vat: true },
        companyVat: 'BH123456789',
        orderState: undefined,
      }),
    ).toEqual({ showTitle: true, showSimplifiedTitle: false });
  });

  test('without a company VAT both flags stay false', () => {
    for (const companyVat of ['', undefined, null]) {
      expect(
        bhReceiptTitleFlags({
          conditions: { code_bh: true, l10n_bh_partner_has_vat: false },
          companyVat,
          orderState: confirmedOrder,
        }),
      ).toEqual({ showTitle: false, showSimplifiedTitle: false });
    }
  });

  test('without the Bahrain condition both flags stay false', () => {
    expect(
      bhReceiptTitleFlags({
        conditions: {},
        companyVat: 'BH123456789',
        orderState: confirmedOrder,
      }),
    ).toEqual({ showTitle: false, showSimplifiedTitle: false });
  });

  test('reads conditions produced by bhReceiptConditions', () => {
    const conditions = bhReceiptConditions({
      companyCountryCode: 'BH',
      commercialPartnerVat: 'BH123456789',
    });
    expect(
      bhReceiptTitleFlags({ conditions, companyVat: 'BH123456789', orderState: 'done' }),
    ).toEqual({ showTitle: true, showSimplifiedTitle: false });
  });
});
