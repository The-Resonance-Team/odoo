import { describe, expect, test } from 'bun:test';

import {
  liquidityAccountTagCommands,
  nemhandelCancelContext,
  nemhandelEdiUserDomain,
  nemhandelJournalButtons,
  nemhandelNotificationAction,
  nemhandelPurchaseJournalDomain,
  nemhandelRejectionWizardAction,
  nemhandelResponsesAction,
} from '../index';

describe('Nemhandel window actions', () => {
  test('the rejection wizard action exists only with a wizard record', () => {
    expect(nemhandelRejectionWizardAction(null)).toBeNull();
    expect(nemhandelRejectionWizardAction(5)).toEqual({
      type: 'ir.actions.act_window',
      name: 'Reject Nemhandel Document',
      view_mode: 'form',
      res_model: 'nemhandel.rejection.wizard',
      target: 'new',
      res_id: 5,
    });
  });

  test('the responses action filters on the move responses', () => {
    expect(nemhandelResponsesAction([3, 7])).toEqual({
      type: 'ir.actions.act_window',
      name: 'Nemhandel Responses',
      view_mode: 'list',
      res_model: 'nemhandel.response',
      domain: [['id', 'in', [3, 7]]],
    });
  });

  test('cancel keeps the cancel result in the context', () => {
    const action = nemhandelRejectionWizardAction(1);
    if (!action) throw new Error('expected an action');
    expect(nemhandelCancelContext(action, { closed: true })).toEqual({
      ...action,
      context: { cancel_res: { closed: true } },
    });
  });
});

describe('Nemhandel journal decisions', () => {
  test('buttons are only turned on', () => {
    expect(
      nemhandelJournalButtons({
        baseShowRefresh: false,
        baseShowFetch: false,
        isNemhandelJournal: true,
        proxyState: 'receiver',
        journalType: 'sale',
      }),
    ).toEqual({ showRefresh: true, showFetch: false });
    expect(
      nemhandelJournalButtons({
        baseShowRefresh: false,
        baseShowFetch: false,
        isNemhandelJournal: true,
        proxyState: 'receiver',
        journalType: 'purchase',
      }),
    ).toEqual({ showRefresh: false, showFetch: true });
    expect(
      nemhandelJournalButtons({
        baseShowRefresh: false,
        baseShowFetch: false,
        isNemhandelJournal: false,
        proxyState: 'receiver',
        journalType: 'purchase',
      }),
    ).toEqual({ showRefresh: false, showFetch: false });
    expect(
      nemhandelJournalButtons({
        baseShowRefresh: true,
        baseShowFetch: true,
        isNemhandelJournal: false,
        proxyState: 'rejected',
        journalType: 'sale',
      }),
    ).toEqual({ showRefresh: true, showFetch: true });
  });

  test('liquidity accounts get the 6480/6470 tag in Denmark only', () => {
    expect(
      liquidityAccountTagCommands({ companyFiscalCountryCode: 'DK', accountType: 'bank' }),
    ).toEqual([{ operation: 'link', xmlid: 'l10n_dk.account_tag_6480' }]);
    expect(
      liquidityAccountTagCommands({ companyFiscalCountryCode: 'DK', accountType: 'cash' }),
    ).toEqual([{ operation: 'link', xmlid: 'l10n_dk.account_tag_6470' }]);
    expect(
      liquidityAccountTagCommands({ companyFiscalCountryCode: 'DK', accountType: 'income' }),
    ).toEqual([]);
    expect(
      liquidityAccountTagCommands({ companyFiscalCountryCode: 'BE', accountType: 'bank' }),
    ).toEqual([]);
    expect(
      liquidityAccountTagCommands({
        companyFiscalCountryCode: 'DK',
        accountType: 'bank',
        baseCommands: [{ operation: 'link', xmlid: 'base.tag' }],
      }),
    ).toEqual([
      { operation: 'link', xmlid: 'base.tag' },
      { operation: 'link', xmlid: 'l10n_dk.account_tag_6480' },
    ]);
  });

  test('the EDI user and purchase journal domains', () => {
    expect(nemhandelEdiUserDomain([4, 9])).toEqual([
      ['company_id.l10n_dk_nemhandel_proxy_state', '=', 'receiver'],
      ['company_id', 'in', [4, 9]],
      ['proxy_type', '=', 'nemhandel'],
    ]);
    expect(nemhandelPurchaseJournalDomain()).toEqual([['type', '=', 'purchase']]);
  });
});

describe('Nemhandel notification action', () => {
  test('is a success notification carrying the next action', () => {
    expect(
      nemhandelNotificationAction({
        title: 'Registered to receive documents.',
        message: 'You can now receive documents via Nemhandel.',
        next: { type: 'ir.actions.act_window_close' },
      }),
    ).toEqual({
      type: 'ir.actions.client',
      tag: 'display_notification',
      params: {
        title: 'Registered to receive documents.',
        type: 'success',
        message: 'You can now receive documents via Nemhandel.',
        next: { type: 'ir.actions.act_window_close' },
      },
    });
  });
});
