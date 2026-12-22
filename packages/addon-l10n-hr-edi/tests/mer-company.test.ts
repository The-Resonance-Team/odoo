import { describe, expect, test } from 'bun:test';

import {
  canActivateMojeracun,
  computeMerConnectionState,
  isMerJournal,
  merPostDecision,
  merPurchaseJournalError,
  merRejectAction,
  merRejectWizardMoveId,
  shouldSearchMerPurchaseJournal,
} from '@odoo/addon-l10n-hr-edi';

describe('MojEracun company state', () => {
  test('a missing credential forces the connection inactive', () => {
    expect(computeMerConnectionState({ username: 'u', password: null, current: 'active' })).toBe(
      'inactive',
    );
    expect(computeMerConnectionState({ username: 'u', password: 'p', current: 'active' })).toBe(
      'active',
    );
  });

  test('a purchase journal is searched only when missing and connected', () => {
    expect(shouldSearchMerPurchaseJournal({ hasJournal: false, connectionState: 'active' })).toBe(
      true,
    );
    expect(shouldSearchMerPurchaseJournal({ hasJournal: true, connectionState: 'active' })).toBe(
      false,
    );
    expect(shouldSearchMerPurchaseJournal({ hasJournal: false, connectionState: 'inactive' })).toBe(
      false,
    );
  });

  test('the configured journal must be a purchase journal', () => {
    expect(merPurchaseJournalError('sale')).toBe(
      'A purchase journal must be used to receive eRacun document via MojEracun.',
    );
    expect(merPurchaseJournalError('purchase')).toBeNull();
    expect(merPurchaseJournalError(null)).toBeNull();
  });

  test('activation needs both credentials', () => {
    expect(canActivateMojeracun({ username: 'u', password: 'p' })).toBe(true);
    expect(canActivateMojeracun({ username: 'u', password: '' })).toBe(false);
  });

  test('the MER journal is the company purchase journal', () => {
    expect(isMerJournal(5, 5)).toBe(true);
    expect(isMerJournal(5, 6)).toBe(false);
  });
});

describe('MojEracun actions and posting', () => {
  test('the reject action opens the wizard for the selected moves', () => {
    expect(merRejectAction([1, 2])).toEqual({
      name: 'Reject MojEracun invoice',
      type: 'ir.actions.act_window',
      view_mode: 'form',
      res_model: 'l10n_hr_edi.mojeracun_reject_wizard',
      target: 'new',
      context: { active_model: 'account.move', active_ids: [1, 2] },
    });
  });

  test('the wizard default move is the first selected id when absent', () => {
    expect(merRejectWizardMoveId(['move_id'], {}, [9])).toBe(9);
    expect(merRejectWizardMoveId(['move_id'], { move_id: 3 }, [9])).toBeUndefined();
    expect(merRejectWizardMoveId(['other'], {}, [9])).toBeUndefined();
  });

  test('posting a MER vendor bill: reject, approve or nothing', () => {
    const base = { hasMerDocumentEid: true, isPurchaseDocument: true };
    expect(merPostDecision({ ...base, businessDocumentStatus: '1' })).toEqual({
      kind: 'error',
      message: 'This vendor bill is already rejected according to the Tax Authority.',
    });
    expect(merPostDecision({ ...base, businessDocumentStatus: '4' })).toEqual({
      kind: 'approve',
      statusUpdate: 0,
      addendumStatus: '0',
    });
    expect(merPostDecision({ ...base, businessDocumentStatus: '99' }).kind).toBe('approve');
    expect(merPostDecision({ ...base, businessDocumentStatus: '0' })).toEqual({ kind: 'none' });
    expect(
      merPostDecision({
        hasMerDocumentEid: false,
        isPurchaseDocument: true,
        businessDocumentStatus: '1',
      }),
    ).toEqual({ kind: 'none' });
  });
});
