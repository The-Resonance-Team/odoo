import { describe, expect, it } from 'bun:test';

import {
  chainHeadOrderDomain,
  chainRetryPlan,
  computeTbaiPosState,
  postDocumentPlan,
  postResultError,
  retryPostError,
  tbaiQrUrl,
} from '../index';
import type { TbaiDocumentState } from '../index';

describe('computeTbaiPosState', () => {
  it('is to_send when required without an invoice', () => {
    expect(
      computeTbaiPosState({ isRequired: true, hasAccountMove: false, postDocumentState: null }),
    ).toBe('to_send');
  });

  it('is empty when an invoice handles the EDI', () => {
    expect(
      computeTbaiPosState({ isRequired: true, hasAccountMove: true, postDocumentState: null }),
    ).toBeNull();
  });

  it('is empty when TicketBAI is not required', () => {
    for (const postDocumentState of [null, 'to_send', 'rejected'] as const) {
      expect(
        computeTbaiPosState({ isRequired: false, hasAccountMove: false, postDocumentState }),
      ).toBeNull();
    }
  });

  it('is sent for an accepted document, even with an invoice', () => {
    expect(
      computeTbaiPosState({
        isRequired: true,
        hasAccountMove: false,
        postDocumentState: 'accepted',
      }),
    ).toBe('sent');
    expect(
      computeTbaiPosState({
        isRequired: true,
        hasAccountMove: true,
        postDocumentState: 'accepted',
      }),
    ).toBe('sent');
  });

  it('does not turn a rejected document into sent', () => {
    expect(
      computeTbaiPosState({
        isRequired: true,
        hasAccountMove: false,
        postDocumentState: 'rejected',
      }),
    ).toBe('to_send');
  });
});

describe('postDocumentPlan', () => {
  it('creates a document when there is none', () => {
    expect(postDocumentPlan(null)).toEqual({ unlinkRejected: false, createDocument: true });
    expect(postDocumentPlan(undefined)).toEqual({ unlinkRejected: false, createDocument: true });
  });

  it('unlinks and recreates a rejected document', () => {
    expect(postDocumentPlan('rejected')).toEqual({ unlinkRejected: true, createDocument: true });
  });

  it('reuses a to-send or accepted document', () => {
    for (const state of ['to_send', 'accepted'] as const) {
      expect(postDocumentPlan(state)).toEqual({ unlinkRejected: false, createDocument: false });
    }
  });
});

describe('postResultError', () => {
  it('returns the web service error first', () => {
    expect(
      postResultError({
        postError: 'connection error',
        documentState: 'accepted',
        responseMessage: 'ok',
      }),
    ).toBe('connection error');
  });

  it('returns nothing for an accepted document', () => {
    expect(
      postResultError({ postError: null, documentState: 'accepted', responseMessage: 'ok' }),
    ).toBeNull();
  });

  it('returns the response message otherwise', () => {
    expect(
      postResultError({
        postError: null,
        documentState: 'rejected',
        responseMessage: 'invalid xml',
      }),
    ).toBe('invalid xml');
    expect(
      postResultError({ postError: undefined, documentState: 'to_send', responseMessage: null }),
    ).toBeNull();
  });
});

describe('retryPostError', () => {
  it('returns the error to raise', () => {
    expect(retryPostError('boom')).toBe('boom');
  });

  it('returns nothing without an error', () => {
    for (const error of [null, undefined, '']) expect(retryPostError(error)).toBeNull();
  });
});

describe('tbaiQrUrl', () => {
  const accepted = { state: 'accepted' as const, qrUrl: 'https://tbai/qr' };
  const rejected = { state: 'rejected' as const, qrUrl: 'https://tbai/rejected' };

  it('prefers the invoice document', () => {
    expect(tbaiQrUrl({ accountMoveDocument: accepted, orderDocument: rejected })).toBe(
      'https://tbai/qr',
    );
  });

  it('falls back to the order document only when the invoice one is empty', () => {
    expect(tbaiQrUrl({ accountMoveDocument: null, orderDocument: accepted })).toBe(
      'https://tbai/qr',
    );
  });

  it('does not fall back from a rejected invoice document', () => {
    expect(tbaiQrUrl({ accountMoveDocument: rejected, orderDocument: accepted })).toBe('');
  });

  it('returns the empty string without an accepted document', () => {
    expect(tbaiQrUrl({ accountMoveDocument: rejected, orderDocument: rejected })).toBe('');
    expect(tbaiQrUrl({ accountMoveDocument: null, orderDocument: null })).toBe('');
  });
});

describe('chainHeadOrderDomain', () => {
  it('searches orders by their post document', () => {
    expect(chainHeadOrderDomain(17)).toEqual([['l10n_es_tbai_post_document_id', '=', 17]]);
  });
});

describe('chainRetryPlan', () => {
  const base = {
    isRequired: true,
    toInvoice: false,
    postError: 'boom',
    chainHeadDocument: { state: 'to_send' as TbaiDocumentState },
    chainHeadOrderIds: [7],
    selfId: 9,
    canCommit: true,
  };

  it('retries a stale chain head, commits and retries itself', () => {
    expect(chainRetryPlan(base)).toEqual({ retryChainHead: true, commit: true, retrySelf: true });
  });

  it('skips the commit when it is not allowed', () => {
    expect(chainRetryPlan({ ...base, canCommit: false })).toEqual({
      retryChainHead: true,
      commit: false,
      retrySelf: true,
    });
  });

  it('does nothing when the post succeeded or the order is not concerned', () => {
    const noRetry = { retryChainHead: false, commit: false, retrySelf: false };
    expect(chainRetryPlan({ ...base, postError: null })).toEqual(noRetry);
    expect(chainRetryPlan({ ...base, postError: '' })).toEqual(noRetry);
    expect(chainRetryPlan({ ...base, isRequired: false })).toEqual(noRetry);
    expect(chainRetryPlan({ ...base, toInvoice: true })).toEqual(noRetry);
  });

  it('does nothing without a chain head document or order', () => {
    const noRetry = { retryChainHead: false, commit: false, retrySelf: false };
    expect(chainRetryPlan({ ...base, chainHeadDocument: null })).toEqual(noRetry);
    expect(chainRetryPlan({ ...base, chainHeadOrderIds: [] })).toEqual(noRetry);
  });

  it('does nothing when the chain head is already accepted', () => {
    expect(chainRetryPlan({ ...base, chainHeadDocument: { state: 'accepted' } })).toEqual({
      retryChainHead: false,
      commit: false,
      retrySelf: false,
    });
  });

  it('does nothing when the chain head order is this order', () => {
    expect(chainRetryPlan({ ...base, chainHeadOrderIds: [9], selfId: 9 })).toEqual({
      retryChainHead: false,
      commit: false,
      retrySelf: false,
    });
  });

  it('retries when the chain-head search returns other orders too', () => {
    expect(chainRetryPlan({ ...base, chainHeadOrderIds: [9, 10], selfId: 9 }).retryChainHead).toBe(
      true,
    );
  });
});
