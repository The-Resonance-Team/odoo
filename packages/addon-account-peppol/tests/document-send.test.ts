import { describe, expect, test } from 'bun:test';

import {
  PEPPOL_ATTACHMENTS_LINKED_MESSAGE,
  PEPPOL_DOCUMENT_SIZE_LIMIT,
  PEPPOL_MAIL_LAYOUT,
  getDefaultInvoiceEdiFormat,
  getDefaultSendingMethods,
  getMovesFailedFileGeneration,
  getPeppolDocumentError,
  getPeppolDocumentSource,
  getPeppolPreSendPlan,
  isPeppolApplicableToCompany,
  isPeppolApplicableToMove,
  isPeppolInfoAlwaysOnCountry,
  shouldShowPartnerWantPeppolAlert,
  shouldShowPdpAlert,
  shouldShowPeppolPartnerWarning,
  shouldShowWhatIsPeppolAlert,
} from '../index';

describe('account.move.send Peppol decisions', () => {
  test('a company is applicable in a Peppol country unless unregistered or rejected', () => {
    // account_move_send.py:214-219
    expect(isPeppolApplicableToCompany({ countryCode: 'BE', proxyState: 'sender' })).toBe(true);
    expect(isPeppolApplicableToCompany({ countryCode: 'US', proxyState: 'sender' })).toBe(false);
    expect(isPeppolApplicableToCompany({ countryCode: 'BE', proxyState: 'not_registered' })).toBe(
      false,
    );
    expect(isPeppolApplicableToCompany({ countryCode: 'BE', proxyState: 'rejected' })).toBe(false);
  });

  test('Peppol is a default sending method only when applicable and the partner country defaults to it', () => {
    // account_move_send.py:18-29
    expect(
      getDefaultSendingMethods({
        defaults: ['email'],
        isApplicable: true,
        partnerCountryCodes: ['BE'],
      }),
    ).toEqual(['email', 'peppol']);
    expect(
      getDefaultSendingMethods({
        defaults: ['email'],
        isApplicable: true,
        partnerCountryCodes: ['US'],
      }),
    ).toEqual(['email']);
    expect(
      getDefaultSendingMethods({
        defaults: ['email'],
        isApplicable: false,
        partnerCountryCodes: ['BE'],
      }),
    ).toEqual(['email']);
    expect(
      getDefaultSendingMethods({
        defaults: ['peppol'],
        isApplicable: true,
        partnerCountryCodes: ['BE'],
      }),
    ).toEqual(['peppol']);
  });

  test('a move is applicable with a valid partner and an available UBL XML', () => {
    // account_move_send.py:221-250
    const base = {
      partnerCountryCode: 'BE',
      companyApplicable: true,
      partnerVerificationState: 'valid',
      companyProxyState: 'sender',
      hasUblFormat: true,
      hasExistingXml: false,
      peppolIsSent: false,
    };
    expect(isPeppolApplicableToMove(base)).toBe(true);
    expect(isPeppolApplicableToMove({ ...base, partnerCountryCode: 'US' })).toBe(false);
    expect(isPeppolApplicableToMove({ ...base, partnerVerificationState: 'not_valid' })).toBe(
      false,
    );
    expect(isPeppolApplicableToMove({ ...base, companyProxyState: 'rejected' })).toBe(false);
    expect(isPeppolApplicableToMove({ ...base, hasUblFormat: false })).toBe(false);
    expect(isPeppolApplicableToMove({ ...base, hasUblFormat: false, hasExistingXml: true })).toBe(
      true,
    );
    expect(
      isPeppolApplicableToMove({
        ...base,
        hasUblFormat: false,
        hasExistingXml: true,
        peppolIsSent: true,
      }),
    ).toBe(false);
  });

  test('a Peppol sending method defaults the invoice format to the partner Peppol format', () => {
    // account_move_send.py:194-199
    expect(
      getDefaultInvoiceEdiFormat({
        sendingMethods: ['peppol'],
        partnerPeppolEdiFormat: 'ubl_bis3',
        superFormat: 'facturx',
      }),
    ).toBe('ubl_bis3');
    expect(
      getDefaultInvoiceEdiFormat({
        sendingMethods: ['email'],
        partnerPeppolEdiFormat: 'ubl_bis3',
        superFormat: 'facturx',
      }),
    ).toBe('facturx');
  });

  test('the XML source: generated, existing unsent, else error', () => {
    // account_move_send.py:161-176
    expect(
      getPeppolDocumentSource({ hasGeneratedXml: true, hasExistingXml: true, peppolIsSent: true }),
    ).toBe('generated');
    expect(
      getPeppolDocumentSource({
        hasGeneratedXml: false,
        hasExistingXml: true,
        peppolIsSent: false,
      }),
    ).toBe('existing');
    expect(
      getPeppolDocumentSource({ hasGeneratedXml: false, hasExistingXml: true, peppolIsSent: true }),
    ).toBe('error');
    expect(
      getPeppolDocumentSource({
        hasGeneratedXml: false,
        hasExistingXml: false,
        peppolIsSent: false,
      }),
    ).toBe('error');
  });

  test('the document errors: missing XML then the 64 MB limit', () => {
    // account_move_send.py:177-191
    expect(getPeppolDocumentError({ source: 'error', formatDescription: 'BIS3' })).toBe(
      'Errors occurred while creating the EDI document (format: BIS3):',
    );
    expect(
      getPeppolDocumentError({ source: 'generated', size: PEPPOL_DOCUMENT_SIZE_LIMIT }),
    ).toBeNull();
    expect(
      getPeppolDocumentError({
        source: 'generated',
        size: PEPPOL_DOCUMENT_SIZE_LIMIT + 1,
        invoiceName: 'INV/1',
        networkName: 'Peppol',
      }),
    ).toBe('Invoice INV/1 exceeds the size limit of 64 MB to be sent via Peppol.');
  });

  test('the pre-send plan opens registration or queues ready moves', () => {
    // account_move_send.py:205-212
    expect(
      getPeppolPreSendPlan({
        companyCount: 1,
        companyCanSend: false,
        moves: [{ id: 1, state: 'ready' }],
      }),
    ).toEqual({ openRegistration: true, toQueue: [] });
    expect(
      getPeppolPreSendPlan({
        companyCount: 1,
        companyCanSend: true,
        moves: [
          { id: 1, state: 'ready' },
          { id: 2, state: false },
          { id: 3, state: 'processing' },
        ],
      }),
    ).toEqual({ openRegistration: false, toQueue: [1, 2] });
    expect(
      getPeppolPreSendPlan({
        companyCount: 2,
        companyCanSend: false,
        moves: [{ id: 1, state: 'ready' }],
      }),
    ).toEqual({ openRegistration: false, toQueue: [1] });
  });

  test('failed file generation targets the Peppol moves with a blocking error', () => {
    // account_move_send.py:252-263
    expect(
      getMovesFailedFileGeneration([
        { id: 1, sendingMethods: ['peppol'], blockingError: 'x' },
        { id: 2, sendingMethods: ['email'], blockingError: 'x' },
        { id: 3, sendingMethods: ['peppol'], blockingError: null },
      ]),
    ).toEqual([1]);
  });

  test('the alert predicates', () => {
    // account_move_send.py:88-150
    expect(shouldShowPeppolPartnerWarning(1, false)).toBe(true);
    expect(shouldShowPeppolPartnerWarning(1, true)).toBe(false);
    expect(shouldShowPeppolPartnerWarning(0, false)).toBe(false);

    expect(
      shouldShowWhatIsPeppolAlert({
        alwaysOnCompanyCount: 1,
        anyMoveNotSent: true,
        invalidOrUnverifiedPartnerCount: 0,
      }),
    ).toBe(true);
    expect(
      shouldShowWhatIsPeppolAlert({
        alwaysOnCompanyCount: 1,
        anyMoveNotSent: true,
        invalidOrUnverifiedPartnerCount: 1,
      }),
    ).toBe(false);
    expect(
      shouldShowWhatIsPeppolAlert({
        alwaysOnCompanyCount: 0,
        anyMoveNotSent: true,
        invalidOrUnverifiedPartnerCount: 0,
      }),
    ).toBe(false);

    expect(
      shouldShowPartnerWantPeppolAlert({
        validPartnerCountries: ['BE'],
        anyMoveNotSent: true,
        partnerCount: 1,
      }),
    ).toBe(true);
    expect(
      shouldShowPartnerWantPeppolAlert({
        validPartnerCountries: ['BE'],
        anyMoveNotSent: true,
        partnerCount: 2,
      }),
    ).toBe(false);
    expect(
      shouldShowPartnerWantPeppolAlert({
        validPartnerCountries: ['US'],
        anyMoveNotSent: true,
        partnerCount: 1,
      }),
    ).toBe(false);

    expect(shouldShowPdpAlert({ disablePdpWarning: false, frenchCompaniesWithoutPdp: 1 })).toBe(
      true,
    );
    expect(shouldShowPdpAlert({ disablePdpWarning: true, frenchCompaniesWithoutPdp: 1 })).toBe(
      false,
    );
    expect(shouldShowPdpAlert({ disablePdpWarning: false, frenchCompaniesWithoutPdp: 0 })).toBe(
      false,
    );

    expect(isPeppolInfoAlwaysOnCountry('BE')).toBe(true);
    expect(isPeppolInfoAlwaysOnCountry('US')).toBe(false);
  });

  test('the mail layout and attachment message are the Peppol ones', () => {
    // account_move_send.py:201-203,361-362
    expect(PEPPOL_MAIL_LAYOUT).toBe(
      'account_peppol.mail_notification_layout_with_responsible_signature_and_peppol',
    );
    expect(PEPPOL_ATTACHMENTS_LINKED_MESSAGE).toBe(
      'The invoice has been sent to the Peppol Access Point. The following attachments were sent with the XML:',
    );
  });
});
