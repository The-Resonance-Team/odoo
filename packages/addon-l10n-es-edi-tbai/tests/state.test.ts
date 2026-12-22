import { describe, expect, test } from 'bun:test';
import {
  checkCanResetToDraft,
  checkCanSend,
  checkCanUnlink,
  computeTbaiIsEnabled,
  computeTbaiIsRequired,
  computeTbaiState,
  documentStateAfterResponse,
  ediDocumentName,
  getAttachmentName,
  isInChain,
  isTbaiApplicable,
  isTbaiLineIgnored,
  showResetToDraft,
} from '@odoo/addon-l10n-es-edi-tbai';

describe('isInChain (l10n_es_edi_tbai_document.py:99-101)', () => {
  test('needs a chain index and an accepted document', () => {
    expect(isInChain({ chainIndex: 1, state: 'accepted' })).toBe(true);
    expect(isInChain({ chainIndex: 0, state: 'accepted' })).toBe(false);
    expect(isInChain({ chainIndex: 1, state: 'to_send' })).toBe(false);
    expect(isInChain({ chainIndex: null, state: null })).toBe(false);
  });
});

describe('computeTbaiIsEnabled (res_company.py:90-94)', () => {
  test('Spanish company with an agency', () => {
    expect(computeTbaiIsEnabled({ countryCode: 'ES', taxAgency: 'gipuzkoa' })).toBe(true);
    expect(computeTbaiIsEnabled({ countryCode: 'ES', taxAgency: null })).toBe(false);
    expect(computeTbaiIsEnabled({ countryCode: 'BE', taxAgency: 'gipuzkoa' })).toBe(false);
  });
});

describe('computeTbaiState (account_move.py:79-89)', () => {
  test('to_send, then sent or cancelled', () => {
    expect(
      computeTbaiState({ isRequired: true, postDocumentState: null, cancelDocumentState: null }),
    ).toBe('to_send');
    expect(
      computeTbaiState({
        isRequired: true,
        postDocumentState: 'accepted',
        cancelDocumentState: null,
      }),
    ).toBe('sent');
    expect(
      computeTbaiState({
        isRequired: true,
        postDocumentState: 'accepted',
        cancelDocumentState: 'accepted',
      }),
    ).toBe('cancelled');
    expect(
      computeTbaiState({ isRequired: false, postDocumentState: null, cancelDocumentState: null }),
    ).toBeNull();
  });
});

describe('computeTbaiIsRequired (account_move.py:91-101)', () => {
  const base = {
    isEnabled: true,
    isSaleDocument: true,
    isPurchaseDocument: false,
    taxAgency: 'gipuzkoa' as const,
    hasNonIgnoredLine: true,
  };

  test('sales always, purchases only on Bizkaia', () => {
    expect(computeTbaiIsRequired(base)).toBe(true);
    expect(
      computeTbaiIsRequired({
        ...base,
        isSaleDocument: false,
        isPurchaseDocument: true,
        taxAgency: 'bizkaia',
      }),
    ).toBe(true);
    expect(
      computeTbaiIsRequired({
        ...base,
        isSaleDocument: false,
        isPurchaseDocument: true,
        taxAgency: 'gipuzkoa',
      }),
    ).toBe(false);
  });

  test('needs an enabled company and one non-ignored line', () => {
    expect(computeTbaiIsRequired({ ...base, isEnabled: false })).toBe(false);
    expect(computeTbaiIsRequired({ ...base, hasNonIgnoredLine: false })).toBe(false);
  });
});

describe('isTbaiLineIgnored (account_move_line.py:6-10)', () => {
  test('an ignore tax on the line', () => {
    expect(isTbaiLineIgnored(['sujeto', 'ignore'])).toBe(true);
    expect(isTbaiLineIgnored(['sujeto'])).toBe(false);
    expect(isTbaiLineIgnored([])).toBe(false);
  });
});

describe('showResetToDraft (account_move.py:103-110)', () => {
  test('a chained entry can never be reset', () => {
    expect(showResetToDraft(true, 1)).toBe(false);
    expect(showResetToDraft(true, 0)).toBe(true);
    expect(showResetToDraft(false, 0)).toBe(false);
  });
});

describe('checkCanResetToDraft (account_move.py:112-121)', () => {
  test('refuses a chained entry unless it is cancelled', () => {
    expect(checkCanResetToDraft({ chainIndex: 1, tbaiState: 'sent' })).toBe(
      "You cannot reset to draft an entry that has been posted to TicketBAI's chain",
    );
    expect(checkCanResetToDraft({ chainIndex: 1, tbaiState: 'cancelled' })).toBeNull();
    expect(checkCanResetToDraft({ chainIndex: 0, tbaiState: 'sent' })).toBeNull();
  });
});

describe('checkCanSend (account_move.py:132-139)', () => {
  const base = {
    moveState: 'posted',
    tbaiState: null,
    taxAgency: 'gipuzkoa' as const,
    isPurchaseDocument: false,
    ref: null,
  };

  test('must be posted', () => {
    expect(checkCanSend({ ...base, moveState: 'draft' })).toBe(
      'Cannot send an entry that is not posted to TicketBAI.',
    );
  });

  test('already sent or cancelled, unless a Batuz correction', () => {
    expect(checkCanSend({ ...base, tbaiState: 'sent' })).toBe(
      'This entry has already been posted.',
    );
    expect(checkCanSend({ ...base, tbaiState: 'cancelled' })).toBe(
      'This entry has already been posted.',
    );
    expect(checkCanSend({ ...base, tbaiState: 'sent', batuzCorrection: true })).toBeNull();
  });

  test('Bizkaia vendor bills need the vendor reference', () => {
    expect(
      checkCanSend({
        ...base,
        taxAgency: 'bizkaia',
        isPurchaseDocument: true,
        ref: null,
      }),
    ).toBe('You need to fill in the Reference field as the invoice number from your vendor.');
    expect(
      checkCanSend({
        ...base,
        taxAgency: 'bizkaia',
        isPurchaseDocument: true,
        ref: 'INV123',
      }),
    ).toBeNull();
  });
});

describe('checkCanUnlink (account_move.py:123-127)', () => {
  test('a chained move cannot be deleted without force_delete', () => {
    expect(checkCanUnlink({ chainIndex: 1 })).toBe(
      'You cannot delete a move that has a TicketBAI chain id.',
    );
    expect(checkCanUnlink({ chainIndex: 1, forceDelete: true })).toBeNull();
    expect(checkCanUnlink({ chainIndex: 0 })).toBeNull();
  });
});

describe('isTbaiApplicable (account_move_send.py:8-10)', () => {
  test('required and still to send', () => {
    expect(isTbaiApplicable({ isRequired: true, tbaiState: 'to_send' })).toBe(true);
    expect(isTbaiApplicable({ isRequired: true, tbaiState: 'sent' })).toBe(false);
    expect(isTbaiApplicable({ isRequired: false, tbaiState: 'to_send' })).toBe(false);
  });
});

describe('documentStateAfterResponse (l10n_es_edi_tbai_document.py:188-196)', () => {
  test('accepted keeps the chain index, rejected resets it', () => {
    expect(documentStateAfterResponse(true)).toEqual({
      state: 'accepted',
      resetChainIndex: false,
    });
    expect(documentStateAfterResponse(false)).toEqual({
      state: 'rejected',
      resetChainIndex: true,
    });
  });
});

describe('attachment names (account_move.py:141-153)', () => {
  test('post and cancel suffixes', () => {
    expect(getAttachmentName('INV/01')).toBe('INV/01_post.xml');
    expect(getAttachmentName('INV/01', true)).toBe('INV/01_cancel.xml');
  });

  test('a vendor bill document is named by the vendor reference', () => {
    expect(ediDocumentName({ name: 'INV/01', ref: 'INV123', isPurchaseDocument: true })).toBe(
      'INV123',
    );
    expect(ediDocumentName({ name: 'INV/01', ref: null, isPurchaseDocument: false })).toBe(
      'INV/01',
    );
  });
});
