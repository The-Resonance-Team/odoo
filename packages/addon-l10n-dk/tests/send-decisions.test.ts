import { describe, expect, test } from 'bun:test';

import {
  nemhandelApplicableToCompany,
  nemhandelApplicableToMove,
  nemhandelDocumentDecision,
  nemhandelFailedGenerationMoveIds,
  nemhandelReceiverIdentification,
  nemhandelSendingMethodCheckbox,
  nemhandelSendWizardDecision,
} from '../index';

describe('Nemhandel applicability', () => {
  test('every proxy state except rejected is applicable', () => {
    expect(nemhandelApplicableToCompany('receiver')).toBe(true);
    expect(nemhandelApplicableToCompany('not_registered')).toBe(true);
    expect(nemhandelApplicableToCompany('rejected')).toBe(false);
  });

  test('a move needs an applicable company, a valid partner and an XML source', () => {
    const base = {
      companyApplicable: true,
      partnerVerificationState: 'valid',
      needUblCiiXml: true,
      hasUblCiiXml: false,
      moveState: null,
    };
    expect(nemhandelApplicableToMove(base)).toBe(true);
    expect(nemhandelApplicableToMove({ ...base, partnerVerificationState: 'not_valid' })).toBe(
      false,
    );
    expect(nemhandelApplicableToMove({ ...base, companyApplicable: false })).toBe(false);
    expect(
      nemhandelApplicableToMove({
        ...base,
        needUblCiiXml: false,
        hasUblCiiXml: true,
        moveState: 'processing',
      }),
    ).toBe(false);
    expect(
      nemhandelApplicableToMove({
        ...base,
        needUblCiiXml: false,
        hasUblCiiXml: true,
        moveState: 'error',
      }),
    ).toBe(true);
  });
});

describe('Nemhandel send wizard', () => {
  const checkbox = { label: 'By Nemhandel' };

  test('a not-verified or VAT-less partner disables the checkbox', () => {
    expect(
      nemhandelSendingMethodCheckbox({
        checkbox,
        partnerVerificationState: 'not_verified',
        partnerHasVat: true,
        ediMode: 'prod',
      }),
    ).toEqual({ label: 'By Nemhandel (no VAT)', readonly: true, checked: false });
    expect(
      nemhandelSendingMethodCheckbox({
        checkbox,
        partnerVerificationState: 'valid',
        partnerHasVat: false,
        ediMode: 'prod',
      }),
    ).toEqual({ label: 'By Nemhandel (no VAT)', readonly: true, checked: false });
  });

  test('test and demo modes append their label', () => {
    expect(
      nemhandelSendingMethodCheckbox({
        checkbox,
        partnerVerificationState: 'valid',
        partnerHasVat: true,
        ediMode: 'test',
      }),
    ).toEqual({ label: 'By Nemhandel (Test)' });
    expect(
      nemhandelSendingMethodCheckbox({
        checkbox,
        partnerVerificationState: 'valid',
        partnerHasVat: true,
        ediMode: 'demo',
      }),
    ).toEqual({ label: 'By Nemhandel (Demo)' });
  });

  test('a valid prod partner keeps the checkbox unchanged', () => {
    expect(
      nemhandelSendingMethodCheckbox({
        checkbox,
        partnerVerificationState: 'valid',
        partnerHasVat: true,
        ediMode: 'prod',
      }),
    ).toBe(checkbox);
  });

  test('sending validates the partner and queues the move', () => {
    expect(
      nemhandelSendWizardDecision({
        sendingMethods: ['nemhandel'],
        partnerVerificationState: 'valid',
      }),
    ).toEqual({ error: null, moveState: 'to_send' });
    expect(
      nemhandelSendWizardDecision({
        sendingMethods: ['nemhandel'],
        partnerVerificationState: 'not_valid',
      }),
    ).toEqual({
      error: "Partner doesn't have a valid Nemhandel configuration.",
      moveState: null,
    });
    expect(
      nemhandelSendWizardDecision({ sendingMethods: ['email'], partnerVerificationState: null }),
    ).toEqual({ error: null, moveState: null });
  });
});

describe('Nemhandel document sending', () => {
  const base = {
    sendingMethods: ['nemhandel'],
    identifierType: '0184',
    identifierValue: '12345674',
    partnerVerificationState: 'valid',
    invoiceEdiFormat: 'oioubl_21',
    applicableToMove: true,
    hasAttachmentValues: false,
    hasUblCiiXml: false,
    moveState: null,
    builderDescription: 'OIOUBL 2.1',
  };

  test('failed file generation marks the move as error', () => {
    expect(
      nemhandelFailedGenerationMoveIds([
        { moveId: 1, sendingMethods: ['nemhandel'], blockingError: 'boom' },
        { moveId: 2, sendingMethods: ['email'], blockingError: 'boom' },
        { moveId: 3, sendingMethods: ['nemhandel'], blockingError: null },
      ]),
    ).toEqual([1]);
  });

  test('missing endpoint data and an invalid partner are errors', () => {
    expect(nemhandelDocumentDecision({ ...base, identifierType: null })).toEqual({
      kind: 'error',
      error: 'The partner is missing Nemhandel Endpoint Type or Value.',
    });
    expect(nemhandelDocumentDecision({ ...base, partnerVerificationState: 'not_valid' })).toEqual({
      kind: 'error',
      error: 'Please verify partner configuration in partner settings.',
    });
  });

  test('an inapplicable move is skipped, and the XML source is chosen', () => {
    expect(nemhandelDocumentDecision({ ...base, applicableToMove: false })).toEqual({
      kind: 'skip',
    });
    expect(nemhandelDocumentDecision({ ...base, hasAttachmentValues: true })).toEqual({
      kind: 'send',
      xmlSource: 'attachment-values',
    });
    expect(nemhandelDocumentDecision({ ...base, hasUblCiiXml: true, moveState: 'error' })).toEqual({
      kind: 'send',
      xmlSource: 'existing-attachment',
    });
    expect(nemhandelDocumentDecision({ ...base, hasUblCiiXml: true, moveState: 'done' })).toEqual({
      kind: 'error',
      error: 'Errors occurred while creating the EDI document (format: OIOUBL 2.1):',
    });
  });

  test('non-Nemhandel methods are skipped and the receiver is type:value', () => {
    expect(nemhandelDocumentDecision({ ...base, sendingMethods: ['email'] })).toEqual({
      kind: 'skip',
    });
    expect(
      nemhandelReceiverIdentification({ identifierType: '0184', identifierValue: '12345674' }),
    ).toBe('0184:12345674');
  });
});
