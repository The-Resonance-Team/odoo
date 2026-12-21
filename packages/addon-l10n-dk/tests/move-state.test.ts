import { describe, expect, test } from 'bun:test';

import {
  NEMHANDEL_MOVE_STATES,
  NEMHANDEL_RESPONSE_CODES,
  NEMHANDEL_RESPONSE_STATES,
  nemhandelCanSendResponse,
  nemhandelCancelError,
  nemhandelMoveState,
} from '../index';

const base = {
  responses: [],
  companyProxyState: null,
  partnerVerificationState: null,
  moveState: null,
  isSaleDocument: false,
  current: null,
};

describe('nemhandelMoveState', () => {
  test('a done response code wins over everything else', () => {
    expect(
      nemhandelMoveState({
        ...base,
        responses: [
          { responseCode: 'BusinessReject', nemhandelState: 'done' },
          { responseCode: 'BusinessAccept', nemhandelState: 'done' },
        ],
        current: 'processing',
      }),
    ).toBe('BusinessReject');
  });

  test('a posted sale document for a receiving company with a valid partner is ready', () => {
    expect(
      nemhandelMoveState({
        ...base,
        companyProxyState: 'receiver',
        partnerVerificationState: 'valid',
        moveState: 'posted',
        isSaleDocument: true,
      }),
    ).toBe('ready');
  });

  test('one missing condition keeps the current state', () => {
    expect(
      nemhandelMoveState({
        ...base,
        companyProxyState: 'receiver',
        partnerVerificationState: 'valid',
        moveState: 'posted',
        isSaleDocument: false,
      }),
    ).toBeNull();
    expect(
      nemhandelMoveState({
        ...base,
        companyProxyState: 'receiver',
        partnerVerificationState: 'valid',
        moveState: 'posted',
        isSaleDocument: true,
        current: 'error',
      }),
    ).toBe('error');
  });

  test('a draft sale document resets unless processing or done', () => {
    expect(
      nemhandelMoveState({
        ...base,
        moveState: 'draft',
        isSaleDocument: true,
        current: 'ready',
      }),
    ).toBeNull();
    expect(
      nemhandelMoveState({
        ...base,
        moveState: 'draft',
        isSaleDocument: true,
        current: 'processing',
      }),
    ).toBe('processing');
    expect(
      nemhandelMoveState({
        ...base,
        moveState: 'draft',
        isSaleDocument: true,
        current: 'done',
      }),
    ).toBe('done');
  });

  test('the selections match the Odoo field definitions', () => {
    expect(NEMHANDEL_MOVE_STATES.map((s) => s.value)).toEqual([
      'ready',
      'to_send',
      'processing',
      'done',
      'BusinessAccept',
      'BusinessReject',
      'error',
    ]);
    expect(NEMHANDEL_RESPONSE_CODES).toEqual([
      { value: 'BusinessAccept', label: 'Approval' },
      { value: 'BusinessReject', label: 'Rejection' },
    ]);
    expect(NEMHANDEL_RESPONSE_STATES.map((s) => s.value)).toEqual([
      'processing',
      'done',
      'error',
      'not_serviced',
    ]);
  });
});

describe('nemhandelCanSendResponse', () => {
  const valid = {
    messageUuid: 'uuid-1',
    moveType: 'in_invoice',
    responses: [],
    partnerResponseSupport: true,
  };

  test('an incoming bill with a response-capable partner can respond', () => {
    expect(nemhandelCanSendResponse(valid)).toBe(true);
    expect(nemhandelCanSendResponse({ ...valid, moveType: 'in_refund' })).toBe(true);
  });

  test('Odoo keeps every response state except error as blocking', () => {
    expect(
      nemhandelCanSendResponse({
        ...valid,
        responses: [{ responseCode: 'BusinessAccept', nemhandelState: 'done' }],
      }),
    ).toBe(false);
    expect(
      nemhandelCanSendResponse({
        ...valid,
        responses: [{ responseCode: 'BusinessAccept', nemhandelState: null }],
      }),
    ).toBe(false);
    expect(
      nemhandelCanSendResponse({
        ...valid,
        responses: [{ responseCode: 'BusinessAccept', nemhandelState: 'not_serviced' }],
      }),
    ).toBe(false);
    expect(
      nemhandelCanSendResponse({
        ...valid,
        responses: [{ responseCode: 'BusinessAccept', nemhandelState: 'error' }],
      }),
    ).toBe(true);
  });

  test('needs an outgoing-capable type, a uuid and partner support', () => {
    expect(nemhandelCanSendResponse({ ...valid, moveType: 'out_invoice' })).toBe(false);
    expect(nemhandelCanSendResponse({ ...valid, messageUuid: null })).toBe(false);
    expect(nemhandelCanSendResponse({ ...valid, partnerResponseSupport: false })).toBe(false);
  });
});

describe('nemhandelCancelError', () => {
  test('a sent move cannot be cancelled', () => {
    expect(nemhandelCancelError(['processing'])).toBe(
      'Cannot cancel an entry that has already been sent to Nemhandel',
    );
    expect(nemhandelCancelError(['done'])).toBe(
      'Cannot cancel an entry that has already been sent to Nemhandel',
    );
    expect(nemhandelCancelError(['ready', null, 'error'])).toBeNull();
    expect(nemhandelCancelError([])).toBeNull();
  });
});
