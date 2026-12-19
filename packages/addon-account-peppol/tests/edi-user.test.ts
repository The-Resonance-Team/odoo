import { describe, expect, test } from 'bun:test';

import {
  classifyPeppolErrorStatus,
  computeParticipantStatusPlan,
  getCanSendDomain,
  getDocumentMessageKind,
  getDocumentsForStatusPlan,
  getDuplicateMessageUuids,
  getIncomingAttachmentName,
  getMessageStatusUpdateBody,
  getPeppolFiletype,
  getPeppolProxyEndpoint,
  getPeppolProxyTypes,
  planMessagesStatus,
  planPeppolResponseMessages,
  removeDuplicateMessageUuids,
  validatePeppolResponse,
} from '../index';

describe('EDI proxy user', () => {
  test('the proxy endpoint prefixes the type and strips leading slashes', () => {
    // account_edi_proxy_user.py:50-56
    expect(getPeppolProxyEndpoint('1/lookup')).toBe('/api/peppol/1/lookup');
    expect(getPeppolProxyEndpoint('/2/participant_status', 'pdp')).toBe(
      '/api/pdp/2/participant_status',
    );
  });

  test('the proxy types and can-send domain', () => {
    // account_edi_proxy_user.py:39-40,173-174
    expect(getPeppolProxyTypes()).toEqual(['peppol']);
    expect(getCanSendDomain()).toEqual(['sender', 'smp_registration', 'receiver']);
  });

  test('the participant status plan', () => {
    // account_edi_proxy_user.py:662-678
    expect(computeParticipantStatusPlan('draft')).toEqual({
      action: 'reset-and-archive',
      localState: 'not_registered',
    });
    expect(computeParticipantStatusPlan('receiver')).toEqual({
      action: 'set-state',
      localState: 'receiver',
    });
    expect(computeParticipantStatusPlan('rejected')).toEqual({
      action: 'set-state',
      localState: 'rejected',
    });
    expect(computeParticipantStatusPlan('unknown')).toEqual({ action: 'warn', localState: null });
  });

  test('error classification: 702 retries, 207 is not serviced, others are errors', () => {
    // account_edi_proxy_user.py:611-633
    expect(classifyPeppolErrorStatus({ error: { code: 702 } }, 'move')).toEqual({
      retry: true,
      final: false,
    });
    expect(classifyPeppolErrorStatus({ error: { code: 207 } }, 'response')).toEqual({
      retry: false,
      final: true,
      state: 'not_serviced',
    });
    const responseError = classifyPeppolErrorStatus(
      { error: { code: 500, data: { message: 'detail' } } },
      'response',
    );
    expect(responseError.state).toBe('error');
    expect(responseError.logBody).toBe('Peppol business response error: detail');
    const moveError = classifyPeppolErrorStatus({ error: { code: 101 } }, 'move');
    expect(moveError.state).toBe('error');
    expect(moveError.logBody).toBe('Something went wrong with your request');
  });

  test('the message status plan updates records and acknowledges finals', () => {
    // account_edi_proxy_user.py:635-652
    const plan = planMessagesStatus(
      {
        a: { document_type: 'Invoice', state: 'done' },
        b: { document_type: 'ApplicationResponse', state: 'processing' },
        c: { error: { code: 702 } },
        d: { error: { code: 101 } },
      },
      {
        a: { kind: 'move', id: 1 },
        b: { kind: 'response', id: 2 },
        c: { kind: 'move', id: 3 },
        d: { kind: 'move', id: 4 },
      },
    );
    expect(plan.processedUuids).toEqual(['a', 'b', 'd']);
    expect(plan.updates.map((update) => [update.uuid, update.state])).toEqual([
      ['a', 'done'],
      ['b', 'processing'],
      ['d', 'error'],
    ]);
    expect(plan.updates[0]?.logBody).toBe('Peppol status update: done');
    expect(getMessageStatusUpdateBody('error')).toBe('Peppol status update: error');
  });

  test('documents for status: moves first, responses fill the batch, overflow drops the last', () => {
    // account_edi_proxy_user.py:586-609
    expect(
      getDocumentsForStatusPlan({
        batchSize: 2,
        moves: [
          { uuid: 'm1', id: 1 },
          { uuid: 'm2', id: 2 },
        ],
        responses: [{ uuid: 'r1', id: 3 }],
      }),
    ).toEqual({
      entries: [
        ['m1', { kind: 'move', id: 1 }],
        ['m2', { kind: 'move', id: 2 }],
      ],
      overflow: false,
    });
    expect(
      getDocumentsForStatusPlan({
        batchSize: 2,
        moves: [{ uuid: 'm1', id: 1 }],
        responses: [
          { uuid: 'r1', id: 3 },
          { uuid: 'r2', id: 4 },
        ],
      }),
    ).toEqual({
      entries: [
        ['m1', { kind: 'move', id: 1 }],
        ['r1', { kind: 'response', id: 3 }],
      ],
      overflow: false,
    });
    expect(
      getDocumentsForStatusPlan({
        batchSize: 1,
        moves: [{ uuid: 'm1', id: 1 }],
        responses: [{ uuid: 'r1', id: 3 }],
      }),
    ).toEqual({ entries: [['m1', { kind: 'move', id: 1 }]], overflow: false });
  });

  test('duplicates are the intersection of message and existing uuids', () => {
    // account_edi_proxy_user.py:422-430,470-475
    expect(getDuplicateMessageUuids(['a', 'b', 'a'], ['b', 'c'])).toEqual(['b']);
    expect(removeDuplicateMessageUuids(['a', 'b', 'a'], ['b'])).toEqual(['a']);
  });

  test('the incoming file type and attachment name', () => {
    // account_edi_proxy_user.py:507-508,528-535
    expect(getPeppolFiletype()).toEqual({ extension: 'xml', mimetype: 'application/xml' });
    expect(getDocumentMessageKind('ApplicationResponse')).toBe('response');
    expect(getDocumentMessageKind('Invoice')).toBe('invoice');
    expect(getIncomingAttachmentName('incoming_invoice', 'xml')).toBe('incoming_invoice.xml');
    expect(getIncomingAttachmentName(null, 'xml')).toBe('attachment.xml');
  });
});

describe('Peppol response sending', () => {
  test('a rejection needs an OPStatusReason clarification', () => {
    // account_edi_proxy_user.py:689-694; peppol_rejection_wizard.py:33-34
    expect(validatePeppolResponse('RE', [])).toBe(
      'At least one reason must be given when rejecting a Peppol invoice.',
    );
    expect(validatePeppolResponse('RE', [{ listIdentifier: 'OPStatusAction' }])).toBe(
      'At least one reason must be given when rejecting a Peppol invoice.',
    );
    expect(validatePeppolResponse('RE', [{ listIdentifier: 'OPStatusReason' }])).toBeNull();
    expect(validatePeppolResponse('AB', [])).toBeNull();
  });

  test('messages pair with moves in order; missing uuids are unsent', () => {
    // account_edi_proxy_user.py:710-745
    const plan = planPeppolResponseMessages({
      referenceMoves: [
        { id: 1, peppolMessageUuid: 'u1', canSendResponse: true },
        { id: 2, peppolMessageUuid: 'u2', canSendResponse: true },
        { id: 3, peppolMessageUuid: 'u3', canSendResponse: true },
      ],
      status: 'AP',
      responseMessages: [{ message_uuid: 'r1' }, { error: { message: 'boom' } }],
    });
    expect(plan.createValues).toEqual([
      { peppolMessageUuid: 'r1', responseCode: 'AP', peppolState: 'processing', moveId: 1 },
    ]);
    expect(plan.sentMoveIds).toEqual([1]);
    expect(plan.unsentMoveIds).toEqual([2, 3]);
    expect(plan.messageBodies[1]).toBe(
      'A Peppol response was sent to the Peppol Access Point declaring you accepted this document.',
    );
    expect(plan.messageBodies[2]).toBe(
      'A Peppol response declaring you accepted this document could not be sent to the Peppol Access Point.<br/>boom',
    );
    expect(plan.messageBodies[3]).toBe(
      'A Peppol response declaring you accepted this document could not be sent to the Peppol Access Point.',
    );
  });
});
