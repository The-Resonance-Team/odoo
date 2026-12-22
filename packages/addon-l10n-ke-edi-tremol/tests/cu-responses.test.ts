import { describe, expect, test } from 'bun:test';

import {
  KeCuResponseError,
  parseKeCuResponses,
  type KeCuDeviceResponse,
} from '@odoo/addon-l10n-ke-edi-tremol';

// Ported from l10n_ke_edi_tremol/models/account_move.py:293-308.

function response(overrides: Partial<KeCuDeviceResponse> = {}): KeCuDeviceResponse {
  return {
    moveId: '42',
    serialNumber: 'SER-42',
    replies: ['READY', 'INV42; https://tims.example/qr ', '01-02-2024 13:45'],
    ...overrides,
  };
}

describe('l10n_ke_cu_responses (account_move.py:293-308)', () => {
  test('extracts the CU fields from the last two replies', () => {
    expect(parseKeCuResponses([response()])).toEqual([
      {
        moveId: 42,
        serialNumber: 'SER-42',
        invoiceNumber: 'INV42',
        qrCode: 'https://tims.example/qr',
        signedAtIso: '2024-02-01T13:45:00.000Z',
      },
    ]);
  });

  test('numeric move id and one-digit date parts', () => {
    const [fields] = parseKeCuResponses([
      response({ moveId: 7, replies: ['X', 'INV1;qr', '1-2-2024 3:04'] }),
    ]);
    expect(fields.moveId).toBe(7);
    expect(fields.signedAtIso).toBe('2024-02-01T03:04:00.000Z');
  });

  test('only the first two ;-separated parts of the signed reply are read', () => {
    const [fields] = parseKeCuResponses([
      response({ replies: ['X', 'INV9;qr;extra', '01-02-2024 13:45'] }),
    ]);
    expect(fields.invoiceNumber).toBe('INV9');
    expect(fields.qrCode).toBe('qr');
  });

  test('malformed replies fail instead of producing partial fields', () => {
    for (const bad of [
      response({ replies: ['only-one'] }),
      response({ replies: ['X', 'no-separator', '01-02-2024 13:45'] }),
      response({ replies: ['X', 'INV;qr', '31-02-2024 13:45'] }),
      response({ replies: ['X', 'INV;qr', 'not a date'] }),
      response({ moveId: 'abc' }),
    ]) {
      expect(() => parseKeCuResponses([bad])).toThrow(KeCuResponseError);
    }
  });
});
