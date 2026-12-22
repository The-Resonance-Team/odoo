import { describe, expect, test } from 'bun:test';

import { ETA_EXTRA_EDIS, etaExtraEdiMode, splitEtaMoves } from '@odoo/addon-l10n-eg-edi-eta';

// Ported from odoo-old/addons/l10n_eg_edi_eta/models/account_move_send.py:8-56
// (Odoo 20 @ 67611077d3ee).
describe('extra ETA EDI descriptors (account_move_send.py:8-27)', () => {
  test('one descriptor per API mode, in Odoo order', () => {
    expect(ETA_EXTRA_EDIS.map((edi) => edi.key)).toEqual([
      'eg_eta_edi_demo',
      'eg_eta_edi_test',
      'eg_eta_edi',
    ]);
    expect(ETA_EXTRA_EDIS.map((edi) => edi.mode)).toEqual(['demo', 'preproduction', 'production']);
    expect(ETA_EXTRA_EDIS.map((edi) => edi.label)).toEqual([
      'To ETA (Demo)',
      'To ETA (Pre-production)',
      'To ETA',
    ]);
  });

  test('a key maps to its mode, an unknown key to null', () => {
    expect(etaExtraEdiMode('eg_eta_edi_demo')).toBe('demo');
    expect(etaExtraEdiMode('eg_eta_edi_test')).toBe('preproduction');
    expect(etaExtraEdiMode('eg_eta_edi')).toBe('production');
    expect(etaExtraEdiMode('eg_eta_edi_other')).toBeNull();
  });
});

describe('send split (account_move_send.py:44-56)', () => {
  test('a demo checkbox wins over the real ones on the same invoice', () => {
    expect(
      splitEtaMoves([
        { id: 1, extraEdis: ['eg_eta_edi_demo'] },
        { id: 2, extraEdis: ['eg_eta_edi_test', 'eg_eta_edi_demo'] },
        { id: 3, extraEdis: ['eg_eta_edi_test'] },
        { id: 4, extraEdis: ['eg_eta_edi'] },
        { id: 5, extraEdis: [] },
      ]),
    ).toEqual({ etaMoves: [3, 4], demoMoves: [1, 2] });
  });
});
