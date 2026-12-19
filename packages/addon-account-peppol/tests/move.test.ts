import { describe, expect, test } from 'bun:test';

import {
  buildPeppolMailInfo,
  buildPeppolResponsesAction,
  buildRejectionWizardAction,
  checkPeppolCancelDocuments,
  checkPeppolMoveUnlink,
  computeDisplaySendButton,
  computePeppolCanSendResponse,
  computePeppolIsSent,
  computePeppolMoveState,
  planPeppolResetDocuments,
} from '../index';

const readyInput = {
  doneResponseCodes: [],
  companyCanSend: true,
  partnerVerificationState: 'valid',
  moveState: 'posted',
  isSaleDocument: true,
  currentPeppolMoveState: false as const,
  peppolIsSent: false,
};

describe('account.move Peppol state', () => {
  test('a done response wins: RE, then AP/PD, else AB', () => {
    // account_move.py:103-111
    expect(computePeppolMoveState({ ...readyInput, doneResponseCodes: ['AB', 'RE'] })).toBe('RE');
    expect(computePeppolMoveState({ ...readyInput, doneResponseCodes: ['AB', 'PD'] })).toBe('AP');
    expect(computePeppolMoveState({ ...readyInput, doneResponseCodes: ['AB'] })).toBe('AB');
  });

  test('a posted sale document of a sending company with a valid partner is ready', () => {
    // account_move.py:112-121
    expect(computePeppolMoveState(readyInput)).toBe('ready');
    expect(computePeppolMoveState({ ...readyInput, companyCanSend: false })).toBe(false);
    expect(computePeppolMoveState({ ...readyInput, partnerVerificationState: 'not_valid' })).toBe(
      false,
    );
    expect(computePeppolMoveState({ ...readyInput, moveState: 'draft' })).toBe(false);
    expect(computePeppolMoveState({ ...readyInput, isSaleDocument: false })).toBe(false);
    expect(computePeppolMoveState({ ...readyInput, currentPeppolMoveState: 'done' })).toBe('done');
  });

  test('a draft unsent sale document clears the state, anything else keeps it', () => {
    // account_move.py:122-126
    expect(
      computePeppolMoveState({
        ...readyInput,
        moveState: 'draft',
        currentPeppolMoveState: 'error',
      }),
    ).toBe(false);
    expect(
      computePeppolMoveState({
        ...readyInput,
        moveState: 'posted',
        isSaleDocument: false,
        currentPeppolMoveState: 'processing',
      }),
    ).toBe('processing');
  });

  test('is sent excludes unset, ready, queued, error and skipped', () => {
    // account_move.py:128-131
    expect(computePeppolIsSent(false)).toBe(false);
    for (const state of ['ready', 'to_send', 'error', 'skipped']) {
      expect(computePeppolIsSent(state)).toBe(false);
    }
    for (const state of ['processing', 'done', 'AB', 'AP', 'RE']) {
      expect(computePeppolIsSent(state)).toBe(true);
    }
  });

  test('a response can be sent on an incoming invoice with no final response', () => {
    // account_move.py:133-142
    const base = {
      peppolMessageUuid: 'uuid',
      moveType: 'in_invoice',
      responses: [],
      partnerResponseSupport: true,
    };
    expect(computePeppolCanSendResponse(base)).toBe(true);
    expect(computePeppolCanSendResponse({ ...base, peppolMessageUuid: null })).toBe(false);
    expect(computePeppolCanSendResponse({ ...base, moveType: 'out_invoice' })).toBe(false);
    expect(computePeppolCanSendResponse({ ...base, partnerResponseSupport: false })).toBe(false);
    expect(
      computePeppolCanSendResponse({
        ...base,
        responses: [{ peppolState: 'done', responseCode: 'AP' }],
      }),
    ).toBe(false);
    expect(
      computePeppolCanSendResponse({
        ...base,
        responses: [{ peppolState: 'done', responseCode: 'AB' }],
      }),
    ).toBe(true);
    // A non-error response with AP/RE blocks, even while processing.
    expect(
      computePeppolCanSendResponse({
        ...base,
        responses: [{ peppolState: 'processing', responseCode: 'RE' }],
      }),
    ).toBe(false);
    // An error response does not block a new attempt.
    expect(
      computePeppolCanSendResponse({
        ...base,
        responses: [{ peppolState: 'error', responseCode: 'RE' }],
      }),
    ).toBe(true);
    expect(
      computePeppolCanSendResponse({
        ...base,
        responses: [{ peppolState: 'not_serviced', responseCode: 'AB' }],
      }),
    ).toBe(false);
  });

  test('the send button is forced for exportable self-invoices', () => {
    // account_move.py:85-91
    expect(computeDisplaySendButton(false, true)).toBe(true);
    expect(computeDisplaySendButton(true, false)).toBe(true);
    expect(computeDisplaySendButton(false, false)).toBe(false);
  });

  test('sent Peppol sale documents cannot be unlinked or cancelled', () => {
    // account_move.py:74-99
    expect(checkPeppolMoveUnlink({ isSaleDocument: true, peppolIsSent: true })).toContain(
      'cannot delete invoices',
    );
    expect(checkPeppolMoveUnlink({ isSaleDocument: false, peppolIsSent: true })).toBeNull();
    expect(checkPeppolCancelDocuments(true)).toContain('Cannot cancel an entry');
    expect(checkPeppolCancelDocuments(true, 'PDP')).toContain('via PDP');
    expect(checkPeppolCancelDocuments(false)).toBeNull();
  });

  test('the reset plan cancels drafts, drafts unhashed posted moves and unlinks ids', () => {
    // account_move.py:172-180
    expect(
      planPeppolResetDocuments({
        moves: [
          { id: 1, state: 'draft' },
          { id: 2, state: 'posted' },
          { id: 3, state: 'posted', inalterableHash: 'hash' },
          { id: 4, state: 'cancel' },
        ],
        idsToDelete: [9],
      }),
    ).toEqual({ toCancelAndSlash: [1], toDraft: [2], toUnlink: [9] });
  });

  test('the rejection wizard action only exists when a move can respond', () => {
    // account_move.py:47-58
    expect(buildRejectionWizardAction([])).toBeNull();
    expect(buildRejectionWizardAction([4, 5])).toEqual({
      type: 'ir.actions.act_window',
      name: 'Reject Peppol Document',
      viewMode: 'form',
      resModel: 'account.peppol.rejection.wizard',
      target: 'new',
      moveIds: [4, 5],
    });
  });

  test('the responses action is a list window filtered on the response ids', () => {
    // account_move.py:60-67
    expect(buildPeppolResponsesAction([1, 2])).toEqual({
      type: 'ir.actions.act_window',
      name: 'Peppol Responses',
      viewMode: 'list',
      resModel: 'account.peppol.response',
      domain: [['id', 'in', [1, 2]]],
    });
  });

  test('the mail footnote needs a sending company and mailing countries on both sides', () => {
    // account_move.py:144-165
    const base = {
      companyProxyState: 'sender',
      companyCountryCode: 'BE',
      partnerCountryCode: 'NL',
      peppolIsSent: true,
      partnerHasVat: true,
      partnerVerificationState: 'valid',
      canSendStates: ['sender', 'smp_registration', 'receiver'],
      mailingCountries: ['BE', 'LU', 'NL', 'SE', 'NO'],
    };
    expect(buildPeppolMailInfo(base)).toEqual({
      peppolCountry: 'NL',
      isPeppolSent: true,
      isPartnerB2c: false,
      partnerOnPeppol: true,
      networkName: 'Peppol',
    });
    expect(buildPeppolMailInfo({ ...base, companyProxyState: 'not_registered' })).toBeNull();
    expect(buildPeppolMailInfo({ ...base, partnerCountryCode: 'FR' })).toBeNull();
    expect(buildPeppolMailInfo({ ...base, partnerHasVat: false })?.isPartnerB2c).toBe(true);
    expect(
      buildPeppolMailInfo({ ...base, partnerVerificationState: 'not_valid_format' })
        ?.partnerOnPeppol,
    ).toBe(true);
    expect(
      buildPeppolMailInfo({ ...base, partnerVerificationState: 'not_valid' })?.partnerOnPeppol,
    ).toBe(false);
  });
});
