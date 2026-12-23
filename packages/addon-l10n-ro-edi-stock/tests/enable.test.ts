import { describe, expect, test } from 'bun:test';

import {
  computeBatchEnable,
  computeBatchEnableAmend,
  computeBatchEnableSend,
  computeEnableFetch,
  computeFieldsReadonly,
  computePickingEnable,
  computePickingEnableAmend,
  computePickingEnableSend,
} from '../index';
import type { EnableSendInput } from '../index';

// Odoo 20 sources: l10n_ro_edi_stock/models/stock_picking.py:370-411 and
// stock_picking_batch.py:135-167.

describe('enable (stock_picking.py:370-377, batch.py:135-138)', () => {
  test('a picking needs no batch, a non-internal type and a Romanian country', () => {
    const base = { pickingTypeCode: 'outgoing', companyCountryCode: 'RO' };
    expect(computePickingEnable(base)).toBe(true);
    expect(computePickingEnable({ ...base, pickingTypeCode: 'incoming' })).toBe(true);
    expect(computePickingEnable({ ...base, pickingTypeCode: 'internal' })).toBe(false);
    expect(computePickingEnable({ ...base, batchId: 5 })).toBe(false);
    expect(computePickingEnable({ ...base, companyCountryCode: 'VN' })).toBe(false);
  });

  test('the batch uses the fiscal country of the company', () => {
    expect(computeBatchEnable({ companyFiscalCountryCode: 'RO' })).toBe(true);
    expect(computeBatchEnable({ companyFiscalCountryCode: 'VN' })).toBe(false);
    expect(computeBatchEnable({})).toBe(false);
  });
});

describe('enable send (stock_picking.py:379-387, batch.py:140-146)', () => {
  test('a picking sends when ready or done, with no sent document', () => {
    const base: EnableSendInput = {
      enable: true,
      state: 'assigned',
      stockState: false,
      hasValidatedDocument: false,
    };
    expect(computePickingEnableSend(base)).toBe(true);
    expect(computePickingEnableSend({ ...base, state: 'done' })).toBe(true);
    expect(computePickingEnableSend({ ...base, state: 'confirmed' })).toBe(false);
    expect(computePickingEnableSend({ ...base, stockState: 'stock_sent' })).toBe(false);
    expect(computePickingEnableSend({ ...base, stockState: 'stock_sending_failed' })).toBe(true);
    expect(computePickingEnableSend({ ...base, hasValidatedDocument: true })).toBe(false);
    expect(computePickingEnableSend({ ...base, enable: false })).toBe(false);
  });

  test('a batch sends from any non-draft state', () => {
    const base: EnableSendInput = {
      enable: true,
      state: 'confirmed',
      stockState: false,
      hasValidatedDocument: false,
    };
    expect(computeBatchEnableSend(base)).toBe(true);
    expect(computeBatchEnableSend({ ...base, state: 'draft' })).toBe(false);
    expect(computeBatchEnableSend({ ...base, stockState: 'stock_validated' })).toBe(false);
    expect(computeBatchEnableSend({ ...base, hasValidatedDocument: true })).toBe(false);
    expect(computeBatchEnableSend({ ...base, enable: false })).toBe(false);
  });
});

describe('enable fetch (stock_picking.py:389-392)', () => {
  test('only while the document waits at ANAF', () => {
    expect(computeEnableFetch({ enable: true, stockState: 'stock_sent' })).toBe(true);
    expect(computeEnableFetch({ enable: true, stockState: 'stock_validated' })).toBe(false);
    expect(computeEnableFetch({ enable: false, stockState: 'stock_sent' })).toBe(false);
  });
});

describe('enable amend (stock_picking.py:394-403, batch.py:153-159)', () => {
  test('the picking groups both amend states under enable', () => {
    const base = { enable: true, hasValidatedDocument: false };
    expect(computePickingEnableAmend({ ...base, stockState: 'stock_validated' })).toBe(true);
    expect(
      computePickingEnableAmend({
        ...base,
        stockState: 'stock_sending_failed',
        hasValidatedDocument: true,
      }),
    ).toBe(true);
    expect(computePickingEnableAmend({ ...base, stockState: 'stock_sending_failed' })).toBe(false);
    expect(
      computePickingEnableAmend({
        ...base,
        enable: false,
        stockState: 'stock_validated',
      }),
    ).toBe(false);
  });

  test('the batch keeps the second branch outside the enable check', () => {
    const base = { enable: true, hasValidatedDocument: false };
    expect(computeBatchEnableAmend({ ...base, stockState: 'stock_validated' })).toBe(true);
    expect(computeBatchEnableAmend({ ...base, stockState: 'stock_sending_failed' })).toBe(false);
    // Odoo precedence: (enable and validated) or (failed and has validated).
    expect(
      computeBatchEnableAmend({
        enable: false,
        stockState: 'stock_sending_failed',
        hasValidatedDocument: true,
      }),
    ).toBe(true);
    expect(
      computeBatchEnableAmend({
        enable: false,
        stockState: 'stock_validated',
        hasValidatedDocument: true,
      }),
    ).toBe(false);
  });
});

describe('fields readonly (stock_picking.py:405-411)', () => {
  test('read-only while the document is at ANAF', () => {
    expect(computeFieldsReadonly('stock_sent')).toBe(true);
    expect(computeFieldsReadonly('stock_validated')).toBe(false);
    expect(computeFieldsReadonly('stock_sending_failed')).toBe(false);
    expect(computeFieldsReadonly(false)).toBe(false);
  });
});
