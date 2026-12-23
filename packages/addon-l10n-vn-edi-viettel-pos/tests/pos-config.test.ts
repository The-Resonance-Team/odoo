import { describe, expect, test } from 'bun:test';

import {
  AUTO_SEND_TO_SINVOICE_DEFAULT,
  applyPosConfigSymbolData,
  computePosSymbol,
} from '@odoo/addon-l10n-vn-edi-viettel-pos';

// Ported from odoo-old/addons/l10n_vn_edi_viettel_pos/models/pos_config.py
// (Odoo 20 @ 67611077d3ee). Odoo runs these as stored computes/loader
// overrides; the rewrite calls the pure functions with the same values.

const SYMBOL = { id: 11, name: 'C25MNK', invoiceTemplateCode: '2/0024' };
const OTHER_SYMBOL = { id: 12, name: 'C25ABC', invoiceTemplateCode: '2/0025' };

describe('computePosSymbol (pos_config.py:20-24)', () => {
  test('keeps an existing POS symbol over the company default', () => {
    expect(computePosSymbol({ posSymbol: SYMBOL, companyDefaultSymbol: OTHER_SYMBOL })).toBe(
      SYMBOL,
    );
  });

  test('copies the company default when the POS has no symbol', () => {
    expect(computePosSymbol({ posSymbol: null, companyDefaultSymbol: OTHER_SYMBOL })).toBe(
      OTHER_SYMBOL,
    );
  });

  test('stays unset when neither symbol exists', () => {
    expect(computePosSymbol({ posSymbol: null, companyDefaultSymbol: null })).toBeNull();
  });
});

describe('applyPosConfigSymbolData (pos_config.py:26-32)', () => {
  test('is applicable when the POS itself has a symbol', () => {
    const data = applyPosConfigSymbolData({
      data: [{ id: 1, l10n_vn_pos_symbol: 11 }],
      countryCode: 'VN',
      companyDefaultSymbol: null,
    });
    expect(data[0]?._is_vn_edi_pos_applicable).toBe(true);
  });

  test('is applicable when only the company default exists', () => {
    const data = applyPosConfigSymbolData({
      data: [{ id: 1, l10n_vn_pos_symbol: false }],
      countryCode: 'VN',
      companyDefaultSymbol: SYMBOL,
    });
    expect(data[0]?._is_vn_edi_pos_applicable).toBe(true);
  });

  test('is not applicable when neither symbol exists', () => {
    const data = applyPosConfigSymbolData({
      data: [{ id: 1, l10n_vn_pos_symbol: false }],
      countryCode: 'VN',
      companyDefaultSymbol: null,
    });
    expect(data[0]?._is_vn_edi_pos_applicable).toBe(false);
  });

  test('adds nothing outside Vietnam', () => {
    const data = applyPosConfigSymbolData({
      data: [{ id: 1, l10n_vn_pos_symbol: 11 }],
      countryCode: 'US',
      companyDefaultSymbol: SYMBOL,
    });
    expect(data[0]).toEqual({ id: 1, l10n_vn_pos_symbol: 11 });
  });

  test('returns the empty list unchanged', () => {
    expect(
      applyPosConfigSymbolData({ data: [], countryCode: 'VN', companyDefaultSymbol: SYMBOL }),
    ).toEqual([]);
  });

  test('does not mutate the input records', () => {
    const record = { id: 1, l10n_vn_pos_symbol: 11 };
    applyPosConfigSymbolData({ data: [record], countryCode: 'VN', companyDefaultSymbol: null });
    expect(record).toEqual({ id: 1, l10n_vn_pos_symbol: 11 });
  });
});

test('auto-send defaults to true (pos_config.py:9)', () => {
  expect(AUTO_SEND_TO_SINVOICE_DEFAULT).toBe(true);
});
