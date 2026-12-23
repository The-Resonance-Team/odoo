import { describe, expect, test } from 'bun:test';

import { computePickingSymbol, showSendButton, type ShowSendButtonInput } from '../index';

// Odoo source: odoo-old/addons/l10n_vn_edi_viettel_stock/models/stock_picking.py
// and its tests: odoo-old/addons/l10n_vn_edi_viettel_stock/tests/test_stock_edi.py
// (test_show_send_button_inter_warehouse, test_show_send_button_transit,
// test_symbol_resolution_warehouse_then_company).

const internalPicking: ShowSendButtonInput = {
  companySendTransferNote: true,
  isSent: false,
  state: 'done',
  location: { usage: 'internal', warehouseId: 1 },
  locationDest: { usage: 'internal', warehouseId: 2 },
  pickingType: { code: 'internal' },
  hasSubcontracting: false,
};

describe('showSendButton', () => {
  test('inter-warehouse transfer shows the button', () => {
    expect(showSendButton(internalPicking)).toBe(true);
  });

  test('incoming receipt hides the button', () => {
    expect(
      showSendButton({
        ...internalPicking,
        state: 'assigned',
        location: { usage: 'supplier', warehouseId: false },
        locationDest: { usage: 'internal', warehouseId: 1 },
        pickingType: { code: 'incoming' },
      }),
    ).toBe(false);
  });

  test('transit destination shows the button until the note is sent', () => {
    const transit: ShowSendButtonInput = {
      ...internalPicking,
      state: 'assigned',
      locationDest: { usage: 'transit', warehouseId: false },
    };
    expect(showSendButton(transit)).toBe(true);
    expect(showSendButton({ ...transit, isSent: true })).toBe(false);
  });

  test('draft or cancelled transfers and disabled companies hide the button', () => {
    expect(showSendButton({ ...internalPicking, state: 'draft' })).toBe(false);
    expect(showSendButton({ ...internalPicking, state: 'cancel' })).toBe(false);
    expect(showSendButton({ ...internalPicking, companySendTransferNote: false })).toBe(false);
  });

  test('same-warehouse internal transfer hides the button', () => {
    expect(
      showSendButton({ ...internalPicking, locationDest: { usage: 'internal', warehouseId: 1 } }),
    ).toBe(false);
  });

  test('subcontractor transfer needs the subcontracting module and a subcontractor', () => {
    const toSubcontractor = {
      ...internalPicking,
      locationDest: { usage: 'internal', warehouseId: 1 },
      pickingType: { code: 'internal', defaultLocationDestSubcontractorIds: [9] },
    };
    expect(showSendButton({ ...toSubcontractor, hasSubcontracting: true })).toBe(true);
    expect(showSendButton({ ...toSubcontractor, hasSubcontracting: false })).toBe(false);
    expect(
      showSendButton({
        ...toSubcontractor,
        hasSubcontracting: true,
        pickingType: { code: 'internal', defaultLocationDestSubcontractorIds: [] },
      }),
    ).toBe(false);
  });
});

describe('computePickingSymbol', () => {
  const warehouseSymbol = { id: 1 };
  const companySymbol = { id: 2 };

  test('warehouse symbol wins, company default is the fallback', () => {
    expect(
      computePickingSymbol({
        countryCode: 'VN',
        warehouseSymbol,
        companyDefaultSymbol: companySymbol,
      }),
    ).toBe(warehouseSymbol);
    expect(
      computePickingSymbol({
        countryCode: 'VN',
        warehouseSymbol: null,
        companyDefaultSymbol: companySymbol,
      }),
    ).toBe(companySymbol);
  });

  test('no symbol at all stays empty', () => {
    expect(
      computePickingSymbol({
        countryCode: 'VN',
        warehouseSymbol: null,
        companyDefaultSymbol: null,
      }),
    ).toBeNull();
  });

  test('a non-VN company gets no symbol', () => {
    expect(
      computePickingSymbol({
        countryCode: 'US',
        warehouseSymbol,
        companyDefaultSymbol: companySymbol,
      }),
    ).toBeNull();
    expect(
      computePickingSymbol({
        countryCode: null,
        warehouseSymbol,
        companyDefaultSymbol: companySymbol,
      }),
    ).toBeNull();
  });
});
