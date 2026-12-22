import { describe, expect, test } from 'bun:test';

import {
  KE_SEND_WARNING_ALERT_KEY,
  keInvoiceRenderError,
  keSendAlert,
  keSendAndPrintBlockMessage,
  keSendWarningMessage,
  keSendWarningMoves,
  type KeFiscalDeviceMove,
} from '@odoo/addon-l10n-ke-edi-tremol';

// Ported from l10n_ke_edi_tremol/models/account_move_send.py:7-45 and
// wizard/account_move_send_wizard.py:8-14.

function move(overrides: Partial<KeFiscalDeviceMove> = {}): KeFiscalDeviceMove {
  return {
    name: 'INV/A',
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

const warning = move();
const filled = move({ name: 'INV/B', ...sent });
const foreign = move({ name: 'INV/C', countryCode: 'UG' });
const oscu = move({ name: 'INV/D', oscuActive: true });

describe('send-and-print warnings (account_move_send.py:7-16)', () => {
  test('only warning moves are selected', () => {
    expect(keSendWarningMoves([warning, filled, foreign, oscu])).toEqual([warning]);
  });

  test('the message lists the header and every warning move name', () => {
    expect(keSendWarningMessage([warning])).toBe(
      'The following documents have no details related to the fiscal device.\nINV/A',
    );
    expect(keSendWarningMessage([warning, move({ name: 'INV/E' })])).toBe(
      'The following documents have no details related to the fiscal device.\nINV/A\nINV/E',
    );
  });
});

describe('_get_alerts KE extension (account_move_send.py:22-31)', () => {
  test('alert descriptor when a move warns', () => {
    expect(keSendAlert([warning, filled])).toEqual({
      key: KE_SEND_WARNING_ALERT_KEY,
      message: 'The following documents have no details related to the fiscal device.\nINV/A',
      actionText: 'View Invoice(s)',
      actionName: 'Check Invoice(s)',
    });
  });

  test('no alert when nothing warns', () => {
    expect(keSendAlert([filled, foreign, oscu])).toBeNull();
  });
});

describe('PDF render hook (account_move_send.py:37-45)', () => {
  test('a Kenyan invoice without device details falls back to proforma', () => {
    expect(keInvoiceRenderError(warning)).toEqual({
      errorTitle:
        'This document does not have details related to the fiscal device, a proforma invoice will be used.',
    });
  });

  test('filled, foreign and OSCU moves have no error', () => {
    expect(keInvoiceRenderError(filled)).toBeNull();
    expect(keInvoiceRenderError(foreign)).toBeNull();
    expect(keInvoiceRenderError(oscu)).toBeNull();
  });
});

describe('action_send_and_print guard (wizard/account_move_send_wizard.py:8-14)', () => {
  test('blocks without fallback, allows with fallback', () => {
    expect(keSendAndPrintBlockMessage([warning], false)).toBe(
      'The following documents have no details related to the fiscal device.\nINV/A',
    );
    expect(keSendAndPrintBlockMessage([warning], true)).toBeNull();
    expect(keSendAndPrintBlockMessage([filled], false)).toBeNull();
  });
});
