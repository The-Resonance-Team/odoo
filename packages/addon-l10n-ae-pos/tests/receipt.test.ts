import { describe, expect, test } from 'bun:test';

import {
  AE_COUNTRY_CODE,
  aeReceiptHeaderFlags,
  isAeCompany,
  withAeReceiptCondition,
} from '@odoo/addon-l10n-ae-pos';

describe('isAeCompany (pos_order.js:5-7)', () => {
  test('only the exact Odoo country code AE matches', () => {
    expect(AE_COUNTRY_CODE).toBe('AE');
    expect(isAeCompany('AE')).toBe(true);
    expect(isAeCompany('SA')).toBe(false);
    expect(isAeCompany('US')).toBe(false);
    expect(isAeCompany('ae')).toBe(false);
  });

  test('a missing country is not AE, like country_id?.code', () => {
    expect(isAeCompany(null)).toBe(false);
    expect(isAeCompany(undefined)).toBe(false);
    expect(isAeCompany('')).toBe(false);
  });
});

describe('withAeReceiptCondition (pos_order_receipt.py:9-12, generate_printer_data.js:8-11)', () => {
  test('an AE company adds code_ae true and keeps every other condition', () => {
    const conditions = {
      basic_receipt: false,
      display_vat: true,
      module_pos_restaurant: false,
    };

    expect(withAeReceiptCondition(conditions, 'AE')).toEqual({
      basic_receipt: false,
      display_vat: true,
      module_pos_restaurant: false,
      code_ae: true,
    });
  });

  test('a non-AE or missing country adds code_ae false', () => {
    expect(withAeReceiptCondition({}, 'SA')).toEqual({ code_ae: false });
    expect(withAeReceiptCondition({}, null)).toEqual({ code_ae: false });
    expect(withAeReceiptCondition({}, undefined)).toEqual({ code_ae: false });
  });

  test('an existing code_ae is overwritten like the Odoo dict assignment', () => {
    expect(withAeReceiptCondition({ code_ae: true }, 'US')).toEqual({ code_ae: false });
    expect(withAeReceiptCondition({ code_ae: false }, 'AE')).toEqual({ code_ae: true });
  });

  test('returns a copy: the input conditions are unchanged', () => {
    const conditions = { display_vat: true };
    const data = withAeReceiptCondition(conditions, 'AE');

    expect(data).not.toBe(conditions);
    expect(conditions).toEqual({ display_vat: true });
  });
});

describe('aeReceiptHeaderFlags (pos_order_receipt.xml:4-13)', () => {
  test('without code_ae the l10n_gcc_pos defaults stay false', () => {
    const gccDefaults = { showTitle: false, showSimplifiedTitle: false };

    expect(aeReceiptHeaderFlags({ codeAe: false, orderState: 'paid', partner: false })).toEqual(
      gccDefaults,
    );
    expect(aeReceiptHeaderFlags({ codeAe: null, orderState: 'paid', partner: false })).toEqual(
      gccDefaults,
    );
    expect(
      aeReceiptHeaderFlags({
        codeAe: undefined,
        orderState: 'draft',
        partner: { isCompany: true },
      }),
    ).toEqual(gccDefaults);
  });

  test('with code_ae, show_title is order state != draft', () => {
    const partner = { isCompany: true };

    expect(aeReceiptHeaderFlags({ codeAe: true, orderState: 'draft', partner }).showTitle).toBe(
      false,
    );
    expect(aeReceiptHeaderFlags({ codeAe: true, orderState: 'paid', partner }).showTitle).toBe(
      true,
    );
    expect(aeReceiptHeaderFlags({ codeAe: true, orderState: 'done', partner }).showTitle).toBe(
      true,
    );
    expect(aeReceiptHeaderFlags({ codeAe: true, orderState: 'cancel', partner }).showTitle).toBe(
      true,
    );
  });

  test('with code_ae, show_simplified_title is B2C or no partner', () => {
    expect(
      aeReceiptHeaderFlags({ codeAe: true, orderState: 'paid', partner: false })
        .showSimplifiedTitle,
    ).toBe(true);
    expect(
      aeReceiptHeaderFlags({ codeAe: true, orderState: 'paid', partner: null }).showSimplifiedTitle,
    ).toBe(true);
    expect(
      aeReceiptHeaderFlags({ codeAe: true, orderState: 'paid', partner: { isCompany: false } })
        .showSimplifiedTitle,
    ).toBe(true);
    expect(
      aeReceiptHeaderFlags({ codeAe: true, orderState: 'paid', partner: { isCompany: true } })
        .showSimplifiedTitle,
    ).toBe(false);
  });

  test('the full title wins over the simplified one for a company partner', () => {
    expect(
      aeReceiptHeaderFlags({ codeAe: true, orderState: 'paid', partner: { isCompany: true } }),
    ).toEqual({
      showTitle: true,
      showSimplifiedTitle: false,
    });
    expect(aeReceiptHeaderFlags({ codeAe: true, orderState: 'draft', partner: false })).toEqual({
      showTitle: false,
      showSimplifiedTitle: true,
    });
  });

  test('the condition and the flags compose like the receipt pipeline', () => {
    const conditions = withAeReceiptCondition({ basic_receipt: false }, 'AE');
    const flags = aeReceiptHeaderFlags({
      codeAe: conditions.code_ae,
      orderState: 'paid',
      partner: { isCompany: false },
    });

    expect(flags).toEqual({ showTitle: true, showSimplifiedTitle: true });
  });
});
