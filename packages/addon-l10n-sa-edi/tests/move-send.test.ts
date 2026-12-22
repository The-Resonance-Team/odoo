import { describe, expect, test } from 'bun:test';

import {
  EXTRA_EDI_LABELS,
  RESOURCE_FIELD_MAPPING,
  SA_EDI,
  SA_EDI_TEST,
  hasSaEdi,
  shouldPostZatca,
  zatcaExtraEdis,
} from '@odoo/addon-l10n-sa-edi';

// Ported from odoo-old/addons/l10n_sa_edi/models/account_move_send.py:39-56
// and l10n_sa_edi_document.py:53-56.

describe('extra EDIs (account_move_send.py:39-44)', () => {
  test('the two ZATCA entries and their labels', () => {
    expect(EXTRA_EDI_LABELS).toEqual({ sa_edi: 'To ZATCA', sa_edi_test: 'To ZATCA (Testing)' });
    expect(zatcaExtraEdis()).toEqual([
      { key: SA_EDI, label: 'To ZATCA', applicability: 'production' },
      { key: SA_EDI_TEST, label: 'To ZATCA (Testing)', applicability: 'testing' },
    ]);
  });

  test('either selection counts as ZATCA', () => {
    expect(hasSaEdi([SA_EDI])).toBe(true);
    expect(hasSaEdi([SA_EDI_TEST])).toBe(true);
    expect(hasSaEdi(['other'])).toBe(false);
    expect(hasSaEdi([])).toBe(false);
  });
});

describe('the web-service hook (account_move_send.py:46-56)', () => {
  test('posts only for a ZATCA EDI with the company lock', () => {
    expect(shouldPostZatca({ extraEdis: [SA_EDI], lockAcquired: true })).toBe(true);
    expect(shouldPostZatca({ extraEdis: [SA_EDI], lockAcquired: false })).toBe(false);
    expect(shouldPostZatca({ extraEdis: [], lockAcquired: true })).toBe(false);
  });
});

describe('resource mapping (l10n_sa_edi_document.py:53-56)', () => {
  test('account.move maps to its computed field', () => {
    expect(RESOURCE_FIELD_MAPPING).toEqual({ 'account.move': 'account_move_id' });
  });
});
