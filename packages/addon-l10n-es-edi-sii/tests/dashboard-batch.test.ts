import { describe, expect, test } from 'bun:test';

import {
  batchChunks,
  companyDomain,
  filterMovesToProcess,
  groupMovesForSii,
  isSiiJournal,
  siiDashboardData,
  siiKanbanState,
  siiOpenPendingAction,
  siiPendingDomain,
  siiStateColor,
  siiUrgencyDate,
} from '../index';
import type { SiiBatchMove } from '../index';

describe('dashboard', () => {
  test('company domain includes False like _check_company_domain', () => {
    expect(companyDomain([])).toEqual([['company_id', '=', false]]);
    expect(companyDomain([1, 2])).toEqual([['company_id', 'in', [1, 2, false]]]);
  });

  test('pending domain is Odoo domain in order', () => {
    expect(siiPendingDomain({ journalIds: [5], companyIds: [1, 2], today: '2019-01-11' })).toEqual([
      ['company_id', 'in', [1, 2, false]],
      ['journal_id', 'in', [5]],
      ['date', '>=', '2019-01-01'],
      ['state', '=', 'posted'],
      ['move_type', '!=', 'entry'],
      ['l10n_es_edi_sii_state', 'in', ['to_send', 'to_cancel']],
    ]);
  });

  test('urgency date is Madrid now minus 36 hours', () => {
    expect(siiUrgencyDate('2019-01-10')).toBe('2019-01-08');
    expect(siiUrgencyDate('2019-01-10T12:00:00')).toBe('2019-01-09');
    expect(siiUrgencyDate(new Date('2019-01-10T00:00:00Z'))).toBe('2019-01-08');
  });

  test('kanban state prefers urgency over errors', () => {
    expect(siiKanbanState(3, '2019-01-05', '2019-01-09')).toBe('urgent');
    expect(siiKanbanState(3, '2019-01-09', '2019-01-09')).toBe('urgent');
    expect(siiKanbanState(3, '2019-01-10', '2019-01-09')).toBe('error');
    expect(siiKanbanState(0, '2019-01-10', '2019-01-09')).toBeNull();
    expect(siiKanbanState(2, null, '2019-01-09')).toBe('error');
  });

  test('state color and dashboard values', () => {
    expect(siiStateColor('urgent')).toBe('danger');
    expect(siiStateColor('error')).toBe('warning');
    expect(siiStateColor(null)).toBe('muted');
    expect(siiDashboardData(2, 'urgent')).toEqual({
      l10n_es_sii_pending_count: 2,
      l10n_es_sii_kanban_state: 'urgent',
      l10n_es_sii_state_color: 'danger',
    });
  });

  test('open pending action', () => {
    const domain = siiPendingDomain({ journalIds: [5], companyIds: [1], today: '2019-01-11' });
    expect(siiOpenPendingAction(domain)).toEqual({
      type: 'ir.actions.act_window',
      name: 'To Send to SII',
      res_model: 'account.move',
      view_mode: 'list,form',
      domain,
      context: { create: false },
    });
  });

  test('only Spanish sale/purchase journals of a SII company are eligible', () => {
    const journal = {
      id: 1,
      type: 'sale',
      countryCode: 'ES',
      companyId: 1,
      companyTaxAgency: 'aeat' as const,
    };
    expect(isSiiJournal(journal)).toBe(true);
    expect(isSiiJournal({ ...journal, type: 'purchase' })).toBe(true);
    expect(isSiiJournal({ ...journal, type: 'entry' })).toBe(false);
    expect(isSiiJournal({ ...journal, countryCode: 'FR' })).toBe(false);
    expect(isSiiJournal({ ...journal, companyTaxAgency: null })).toBe(false);
  });
});

const move = (id: number, overrides: Partial<SiiBatchMove> = {}): SiiBatchMove => ({
  id,
  companyId: 1,
  moveType: 'out_invoice',
  state: 'posted',
  isRequired: true,
  documents: [],
  ...overrides,
});

describe('batch sending', () => {
  test('chunks by size in order', () => {
    expect(batchChunks([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(batchChunks([], 2)).toEqual([]);
  });

  test('only required and posted moves are processed', () => {
    expect(
      filterMovesToProcess([
        move(1),
        move(2, { state: 'draft' }),
        move(3, { isRequired: false }),
      ]).map((m) => m.id),
    ).toEqual([1]);
  });

  test('groups by company, direction and registration CSV, in first-seen order', () => {
    const groups = groupMovesForSii([
      move(1, { documents: [{ csv: 'CSV' }] }),
      move(2, { moveType: 'in_invoice' }),
      move(3, { documents: [{ csv: 'CSV' }] }),
      move(4, { companyId: 2 }),
    ]);
    expect(groups.map((group) => group.map((m) => m.id))).toEqual([[1, 3], [2], [4]]);
  });

  test('groups are chunked at 1000 moves', () => {
    const moves = Array.from({ length: 1001 }, (_, index) => move(index + 1));
    const groups = groupMovesForSii(moves);
    expect(groups).toHaveLength(2);
    expect(groups[0]).toHaveLength(1000);
    expect(groups[1]).toHaveLength(1);
  });
});
