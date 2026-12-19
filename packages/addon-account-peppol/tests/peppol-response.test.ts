import { describe, expect, test } from 'bun:test';

import { buildRejectionMessage, classifyResponseStatus, planPeppolImportResponse } from '../index';

const clarifications = [
  {
    listIdentifier: 'OPStatusReason',
    code: 'RE-1',
    name: 'Wrong amount',
    description: 'Amount mismatch',
  },
  {
    listIdentifier: 'OPStatusAction',
    code: 'AC-1',
    name: 'Fix amount',
    description: 'Adjust the amount',
  },
];

describe('Peppol business responses', () => {
  test('both reason code and reason text use the text', () => {
    // account_edi_proxy_user.py:268-273
    expect(
      classifyResponseStatus(
        { reasonCode: { listId: 'OPStatusReason', text: 'RE-1' }, reason: 'Free text' },
        clarifications,
      ),
    ).toEqual({ bucket: 'OPStatusReason', message: 'Free text' });
  });

  test('only a code is resolved through the clarification table', () => {
    // account_edi_proxy_user.py:274-281
    expect(
      classifyResponseStatus(
        { reasonCode: { listId: 'OPStatusReason', text: 'RE-1' } },
        clarifications,
      ),
    ).toEqual({ bucket: 'OPStatusReason', message: 'Wrong amount' });
    expect(
      classifyResponseStatus(
        { reasonCode: { listId: 'OPStatusReason', text: 'UNKNOWN' } },
        clarifications,
      ),
    ).toEqual({ bucket: 'OPStatusReason', message: 'UNKNOWN' });
  });

  test('only a reason is matched on name or description, else miscellaneous', () => {
    // account_edi_proxy_user.py:282-287
    expect(classifyResponseStatus({ reason: 'Fix amount' }, clarifications)).toEqual({
      bucket: 'OPStatusAction',
      message: 'Fix amount',
    });
    expect(classifyResponseStatus({ reason: 'Amount mismatch' }, clarifications)).toEqual({
      bucket: 'OPStatusReason',
      message: 'Amount mismatch',
    });
    expect(classifyResponseStatus({ reason: 'Other' }, clarifications)).toEqual({
      bucket: 'other',
      message: 'Other',
    });
  });

  test('the rejection message has the three Odoo sections joined by <br/>', () => {
    // account_edi_proxy_user.py:289-306
    expect(
      buildRejectionMessage(
        { OPStatusReason: ['a', 'b'], OPStatusAction: ['c'], other: ['d'] },
        (items) => items.join('|'),
      ),
    ).toBe(
      '<b>Reasons:</b><br>a|b<br/><b>Suggested actions:</b><br>c<br/><b>Miscellaneous:</b><br>d',
    );
    expect(buildRejectionMessage({ OPStatusReason: [], OPStatusAction: [], other: [] })).toBe('');
  });

  test('an import response is created only for a known code and a found move', () => {
    // account_edi_proxy_user.py:300-329
    const base = {
      originMoveId: 7,
      responseCode: 'AB',
      knownResponseCodes: ['AB', 'AP', 'RE'],
      uuid: 'uuid',
      state: 'done',
      rejectionMessage: '',
    };
    expect(planPeppolImportResponse({ ...base, originMoveId: null })).toEqual({});
    expect(planPeppolImportResponse({ ...base, responseCode: 'XX' })).toEqual({});
    expect(planPeppolImportResponse(base)).toEqual({
      create: { peppolMessageUuid: 'uuid', responseCode: 'AB', peppolState: 'done', moveId: 7 },
      logBody: 'The Peppol receiver of this document replied that he has received it.',
    });
    expect(planPeppolImportResponse({ ...base, responseCode: 'AP' }).logBody).toBe(
      'The Peppol receiver of this document replied that he has accepted it.',
    );
    expect(
      planPeppolImportResponse({ ...base, responseCode: 'RE', rejectionMessage: '<b>Reasons:</b>' })
        .logBody,
    ).toBe(
      'The Peppol receiver of this document has rejected it with the following information:<br/><b>Reasons:</b>',
    );
    expect(planPeppolImportResponse({ ...base, state: 'processing' }).logBody).toBeUndefined();
  });
});
