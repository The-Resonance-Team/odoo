import { describe, expect, test } from 'bun:test';

import {
  isKeFiscalDeviceDetailsFilled,
  isKeSendWarningMove,
  showKeSendButton,
  type KeFiscalDeviceMove,
} from '@odoo/addon-l10n-ke-edi-tremol';

// Ported from l10n_ke_edi_tremol/models/account_move.py:38-47, 111-122 and
// models/account_move_send.py:7-9.

function move(overrides: Partial<KeFiscalDeviceMove> = {}): KeFiscalDeviceMove {
  return {
    name: 'INV/2023/00001',
    countryCode: 'KE',
    state: 'posted',
    moveType: 'out_invoice',
    qrCode: null,
    oscuActive: false,
    cuInvoiceNumber: null,
    cuSerialNumber: null,
    cuDatetime: null,
    ...overrides,
  };
}

const sent: Partial<KeFiscalDeviceMove> = {
  cuInvoiceNumber: 'CU-42',
  cuSerialNumber: 'SER-42',
  qrCode: 'https://tims.example/qr',
  cuDatetime: '2024-02-01 13:45:00',
};

describe('_compute_l10n_ke_cu_show_send_button (account_move.py:38-47)', () => {
  test('a posted Kenyan invoice without QR code shows the button', () => {
    expect(showKeSendButton(move())).toBe(true);
    expect(showKeSendButton(move({ moveType: 'out_refund' }))).toBe(true);
  });

  test('each condition can hide the button', () => {
    expect(showKeSendButton(move({ countryCode: 'UG' }))).toBe(false);
    expect(showKeSendButton(move({ qrCode: 'qr' }))).toBe(false);
    expect(showKeSendButton(move({ state: 'draft' }))).toBe(false);
    expect(showKeSendButton(move({ moveType: 'in_invoice' }))).toBe(false);
    expect(showKeSendButton(move({ oscuActive: true }))).toBe(false);
  });
});

describe('_l10n_ke_fiscal_device_details_filled (account_move.py:111-122)', () => {
  test('all four device values on a Kenyan move', () => {
    expect(isKeFiscalDeviceDetailsFilled(move(sent))).toBe(true);
  });

  test('each missing value blocks', () => {
    for (const key of ['cuInvoiceNumber', 'cuSerialNumber', 'qrCode', 'cuDatetime'] as const) {
      expect(isKeFiscalDeviceDetailsFilled(move({ ...sent, [key]: null }))).toBe(false);
    }
    expect(isKeFiscalDeviceDetailsFilled(move({ ...sent, countryCode: 'UG' }))).toBe(false);
  });

  test('an OSCU company never blocks', () => {
    expect(isKeFiscalDeviceDetailsFilled(move({ oscuActive: true }))).toBe(true);
  });
});

describe('_get_l10n_ke_edi_tremol_warning_moves filter (account_move_send.py:7-9)', () => {
  test('only Kenyan moves without device details warn', () => {
    expect(isKeSendWarningMove(move())).toBe(true);
    expect(isKeSendWarningMove(move(sent))).toBe(false);
    expect(isKeSendWarningMove(move({ countryCode: 'UG' }))).toBe(false);
    expect(isKeSendWarningMove(move({ oscuActive: true }))).toBe(false);
  });
});
