import { describe, expect, test } from 'bun:test';

import {
  PDP_MAX_XML_SIZE,
  getDefaultSendingMethods,
  getDefaultInvoiceEdiFormat,
  isPeppolMethodApplicableToCompany,
  getPeppolDocumentParams,
  getPeppolCheckboxLabel,
  CheckboxReasonInput,
  getPeppolCheckboxAddendumDisableReason,
  chooseAnnuaireIdentifier,
  getPeppolPartnerWantPeppolMessage,
  getPeppolWhatIsPeppolMessage,
  PEPPOL_WHAT_IS_PDP_MESSAGE,
  usesFrenchActivationDialog,
  getPeppolAttachmentsLinkedMessage,
} from '../index';

describe('sending methods and formats (account_move_send.py:8-33)', () => {
  test('B2C invoices of a PDP company go by email', () => {
    expect(
      getDefaultSendingMethods({ proxyType: 'pdp', isB2c: true, fallback: ['peppol'] }),
    ).toEqual(['email']);
    expect(
      getDefaultSendingMethods({ proxyType: 'pdp', isB2c: false, fallback: ['peppol'] }),
    ).toEqual(['peppol']);
    expect(
      getDefaultSendingMethods({ proxyType: 'peppol', isB2c: true, fallback: ['peppol'] }),
    ).toEqual(['peppol']);
  });

  test('a PDP partner sent through Peppol uses the French UBL format', () => {
    expect(
      getDefaultInvoiceEdiFormat({
        sendingMethods: ['peppol'],
        isPdpPartner: true,
        fallback: 'ubl_bis3',
      }),
    ).toBe('ubl_21_fr');
    expect(
      getDefaultInvoiceEdiFormat({
        sendingMethods: ['email'],
        isPdpPartner: true,
        fallback: 'ubl_bis3',
      }),
    ).toBe('ubl_bis3');
    expect(
      getDefaultInvoiceEdiFormat({
        sendingMethods: ['peppol'],
        isPdpPartner: false,
        fallback: 'ubl_bis3',
      }),
    ).toBe('ubl_bis3');
  });

  test('the Peppol method needs a receiver proxy', () => {
    expect(
      isPeppolMethodApplicableToCompany({
        method: 'peppol',
        proxyType: 'pdp',
        proxyState: 'receiver',
        fallback: false,
      }),
    ).toBe(true);
    expect(
      isPeppolMethodApplicableToCompany({
        method: 'peppol',
        proxyType: 'pdp',
        proxyState: 'smp_registration',
        fallback: true,
      }),
    ).toBe(false);
    expect(
      isPeppolMethodApplicableToCompany({
        method: 'email',
        proxyType: 'pdp',
        proxyState: 'receiver',
        fallback: true,
      }),
    ).toBe(true);
  });
});

describe('PDP document parameters (account_move_send.py:34-46)', () => {
  const base = {
    proxyType: 'pdp',
    hasEdiUser: true,
    invoiceName: 'INV/1',
    xmlSizeBytes: 1000 as number | null | undefined,
    document: { filename: 'inv.xml' } as Record<string, unknown> | null,
    sendToPpf: true,
  };

  test('a PDP document is flow 2 and Peppol-only without the PPF', () => {
    expect(getPeppolDocumentParams(base).document).toEqual({
      filename: 'inv.xml',
      flow_number: 2,
      force_peppol_only: false,
    });
    expect(getPeppolDocumentParams({ ...base, sendToPpf: false }).document).toEqual({
      filename: 'inv.xml',
      flow_number: 2,
      force_peppol_only: true,
    });
  });

  test('the 10 MB limit', () => {
    expect(PDP_MAX_XML_SIZE).toBe(10000000);
    expect(
      getPeppolDocumentParams({ ...base, xmlSizeBytes: PDP_MAX_XML_SIZE }).error,
    ).toBeUndefined();
    expect(getPeppolDocumentParams({ ...base, xmlSizeBytes: PDP_MAX_XML_SIZE + 1 })).toEqual({
      document: null,
      error: 'Invoice INV/1 exceeds the size limit of 10 MB to be sent via Approved Platform.',
    });
  });

  test('non-PDP users and missing documents pass through', () => {
    expect(getPeppolDocumentParams({ ...base, proxyType: 'peppol' }).document).toEqual({
      filename: 'inv.xml',
    });
    expect(getPeppolDocumentParams({ ...base, hasEdiUser: false }).document).toEqual({
      filename: 'inv.xml',
    });
    expect(getPeppolDocumentParams({ ...base, document: null }).document).toBeNull();
  });
});

describe('send wizard reasons and labels (account_move_send_wizard.py:11-44)', () => {
  const reason = (overrides: Partial<CheckboxReasonInput> = {}) =>
    getPeppolCheckboxAddendumDisableReason({
      peppolIsSent: false,
      partnerIsPdp: true,
      usesFrenchTerminology: true,
      verificationState: 'valid',
      companyProxyState: 'receiver',
      canSendDomain: ['receiver'],
      partnerIsB2c: false,
      verificationDisplayStateLabel: 'Partner is not in the annuaire',
      fallbackReason: '',
      ...overrides,
    });

  test('the checkbox label follows the terminology', () => {
    expect(getPeppolCheckboxLabel({ usesFrenchTerminology: true, defaultLabel: 'by Peppol' })).toBe(
      'by the Approved Platform',
    );
    expect(
      getPeppolCheckboxLabel({ usesFrenchTerminology: false, defaultLabel: 'by Peppol' }),
    ).toBe('by Peppol');
  });

  test('an already sent document keeps the generic reason', () => {
    expect(reason({ peppolIsSent: true, fallbackReason: ' (Previously sent)' })).toBe(
      ' (Previously sent)',
    );
  });

  test('a non-PDP partner gets the French availability reason when unverified', () => {
    expect(
      reason({ partnerIsPdp: false, verificationState: 'not_valid', fallbackReason: ' (generic)' }),
    ).toBe(' (Customer not available for French E-Invoicing)');
    expect(
      reason({
        partnerIsPdp: false,
        verificationState: 'not_verified',
        fallbackReason: ' (generic)',
      }),
    ).toBe(' (Customer not available for French E-Invoicing)');
    expect(
      reason({ partnerIsPdp: false, verificationState: 'valid', fallbackReason: ' (generic)' }),
    ).toBe(' (generic)');
    expect(
      reason({
        partnerIsPdp: false,
        usesFrenchTerminology: false,
        verificationState: 'not_valid',
        fallbackReason: ' (generic)',
      }),
    ).toBe(' (generic)');
  });

  test('PDP partners report the first blocking reason', () => {
    expect(reason({ companyProxyState: 'not_registered' })).toBe(' (Not registered)');
    expect(reason({ companyProxyState: null })).toBe(' (Not registered)');
    expect(reason({ partnerIsB2c: true })).toBe(' (No Siren/Siret)');
    expect(reason({ verificationState: 'not_valid' })).toBe(' (Partner is not in the annuaire)');
    expect(reason({ verificationState: 'not_verified' })).toBe(' (Partner is not in the annuaire)');
    expect(reason()).toBe('');
  });
});

describe('annuaire identifier choice (account_move_send_wizard.py:58-79)', () => {
  test('a single identifier wins', () => {
    expect(chooseAnnuaireIdentifier({ identifiers: ['968515759'], siren: null, siret: null })).toBe(
      '968515759',
    );
  });

  test('no identifier is null', () => {
    expect(chooseAnnuaireIdentifier({ identifiers: [], siren: '1', siret: '2' })).toBeNull();
  });

  test('the SIREN_SIRET match is preferred, then the SIREN, then the shortest', () => {
    const identifiers = ['968515759_96851575900034', '968515759', '968515759_96851575905823'];
    expect(
      chooseAnnuaireIdentifier({ identifiers, siren: '968515759', siret: '96851575905808' }),
    ).toBe('968515759');
    expect(
      chooseAnnuaireIdentifier({ identifiers, siren: '968515759', siret: '96851575900034' }),
    ).toBe('968515759_96851575900034');
    expect(chooseAnnuaireIdentifier({ identifiers: ['111', '2222'], siren: '9', siret: '9' })).toBe(
      '111',
    );
  });

  test('duplicates are removed', () => {
    expect(chooseAnnuaireIdentifier({ identifiers: ['A', 'A'], siren: null, siret: null })).toBe(
      'A',
    );
  });
});

describe('messages and activation (account_move_send.py:52-106)', () => {
  test('French terminology wording', () => {
    expect(getPeppolWhatIsPeppolMessage({ usesFrenchTerminology: true, fallback: 'generic' })).toBe(
      'You can send this invoice electronically via the Approved Platform.',
    );
    expect(
      getPeppolWhatIsPeppolMessage({ usesFrenchTerminology: false, fallback: 'generic' }),
    ).toBe('generic');
    expect(PEPPOL_WHAT_IS_PDP_MESSAGE).toBe(
      'Consider registering to use the Approved Platform for French E-Invoicing',
    );
    expect(getPeppolAttachmentsLinkedMessage({ proxyType: 'pdp', fallback: 'generic' })).toBe(
      'The invoice has been sent to the Approved Platform. The following attachments were sent with the XML:',
    );
    expect(getPeppolAttachmentsLinkedMessage({ proxyType: 'peppol', fallback: 'generic' })).toBe(
      'generic',
    );
  });

  test('partner request message uses the French wording when relevant', () => {
    expect(
      getPeppolPartnerWantPeppolMessage({
        partnersDisplayName: 'ACME',
        hasFrenchRelevantMoves: true,
        fallback: 'generic',
      }),
    ).toBe('ACME has requested electronic invoices reception via French E-Invoicing.');
    expect(
      getPeppolPartnerWantPeppolMessage({
        partnersDisplayName: 'ACME',
        hasFrenchRelevantMoves: false,
        fallback: 'generic',
      }),
    ).toBe('generic');
  });

  test('the French activation dialog needs one French company not sendable through PDP', () => {
    const base = {
      companyCount: 1,
      usesFrenchTerminology: true,
      proxyState: 'receiver',
      canSendDomain: ['receiver'],
      proxyType: 'pdp',
    };
    expect(usesFrenchActivationDialog(base)).toBe(false);
    expect(usesFrenchActivationDialog({ ...base, proxyType: 'peppol' })).toBe(true);
    expect(usesFrenchActivationDialog({ ...base, proxyState: 'not_registered' })).toBe(true);
    expect(usesFrenchActivationDialog({ ...base, companyCount: 2 })).toBe(false);
    expect(usesFrenchActivationDialog({ ...base, usesFrenchTerminology: false })).toBe(false);
  });
});
