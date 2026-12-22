import { describe, expect, test } from 'bun:test';

import {
  PDP_ENDPOINT,
  PDP_TEST_ENDPOINT,
  getEinvoicingNetworkName,
  getEinvoicingIdentifierName,
  computePdpRegistered,
  computeF10EnableReporting,
  getPdpIapUrl,
  PDP_SUPPORTED_DOCUMENT_TYPES,
  pdpAllowsDocumentReception,
  getFlow10StartDate,
  getF10MoveKind,
  isPdpPartner,
  getPdpDisplayVerificationState,
  isB2c,
  getSuggestedInvoiceEdiFormat,
  getSuggestedPeppolEdiFormat,
  getVerificationChannel,
  getAnnuaireVerificationState,
  renameInvoiceSendingMethodSelection,
  getInvalidPdpSendPartners,
} from '../index';

describe('company decisions (res_company.py:92-271)', () => {
  test('network and identifier names follow the terminology', () => {
    expect(getEinvoicingNetworkName('FR', 'Peppol')).toBe('the Approved Platform');
    expect(getEinvoicingNetworkName('GP', 'Peppol')).toBe('the Approved Platform');
    expect(getEinvoicingNetworkName('BE', 'Peppol')).toBe('Peppol');
    expect(getEinvoicingIdentifierName('FR', 'Peppol EAS and/or Endpoint identifier')).toBe(
      'French e-invoicing identifier',
    );
    expect(getEinvoicingIdentifierName('BE', 'Peppol EAS and/or Endpoint identifier')).toBe(
      'Peppol EAS and/or Endpoint identifier',
    );
  });

  test('registration needs a receiver proxy and a started annuaire date', () => {
    expect(
      computePdpRegistered({
        proxyState: 'receiver',
        annuaireStartDate: '2025-01-01',
        today: '2025-01-01',
      }),
    ).toBe(true);
    expect(
      computePdpRegistered({
        proxyState: 'receiver',
        annuaireStartDate: '2025-01-02',
        today: '2025-01-01',
      }),
    ).toBe(false);
    expect(
      computePdpRegistered({
        proxyState: 'receiver',
        annuaireStartDate: null,
        today: '2025-01-01',
      }),
    ).toBe(false);
    expect(
      computePdpRegistered({
        proxyState: 'smp_registration',
        annuaireStartDate: '2025-01-01',
        today: '2025-01-01',
      }),
    ).toBe(false);
  });

  test('Flow 10 reporting needs the PPF, an EDI user, FR and EUR', () => {
    const base = {
      sendToPpf: true,
      hasEdiUser: true,
      fiscalCountryCode: 'FR',
      currencyName: 'EUR',
    };
    expect(computeF10EnableReporting(base)).toBe(true);
    expect(computeF10EnableReporting({ ...base, sendToPpf: false })).toBe(false);
    expect(computeF10EnableReporting({ ...base, hasEdiUser: false })).toBe(false);
    expect(computeF10EnableReporting({ ...base, fiscalCountryCode: 'BE' })).toBe(false);
    expect(computeF10EnableReporting({ ...base, currencyName: 'USD' })).toBe(false);
  });

  test('the IAP URL is production only in prod mode', () => {
    expect(PDP_ENDPOINT).toBe('https://pdp.odoo.com');
    expect(PDP_TEST_ENDPOINT).toBe('https://pdp.test.odoo.com');
    expect(getPdpIapUrl('prod')).toBe(PDP_ENDPOINT);
    expect(getPdpIapUrl('test')).toBe(PDP_TEST_ENDPOINT);
    expect(getPdpIapUrl('demo')).toBe(PDP_TEST_ENDPOINT);
  });

  test('PDP document types', () => {
    expect(PDP_SUPPORTED_DOCUMENT_TYPES.size).toBe(11);
    expect(
      PDP_SUPPORTED_DOCUMENT_TYPES.get(
        'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2::Invoice##urn:cen.eu:en16931:2017::2.1',
      ),
    ).toBe('UBL V2.1 Invoice');
    expect([...PDP_SUPPORTED_DOCUMENT_TYPES.values()]).toContain(
      'French CDAR (Lifecycle Messages)',
    );
  });

  test('a French company does not receive through Peppol', () => {
    expect(pdpAllowsDocumentReception(true, 'FR')).toBe(false);
    expect(pdpAllowsDocumentReception(true, 'BE')).toBe(true);
    expect(pdpAllowsDocumentReception(false, 'BE')).toBe(false);
  });

  test('the flow 10 start date is the period start of the parameter or annuaire date', () => {
    expect(
      getFlow10StartDate({ annuaireStartDate: '2025-09-15', periodicity: 'normal_monthly' }),
    ).toBe('2025-09-01');
    expect(
      getFlow10StartDate({
        parameterStartDate: '2025-10-05',
        annuaireStartDate: '2025-09-15',
        periodicity: 'simplified_bimonthly',
      }),
    ).toBe('2025-09-01');
    expect(getFlow10StartDate({ periodicity: 'normal_monthly' })).toBeNull();
  });

  test('Flow 10 move kinds mirror the SQL selection', () => {
    expect(getF10MoveKind({ moveType: 'entry', hasReconciledReceivableOrPayableLine: true })).toBe(
      'payment',
    );
    expect(
      getF10MoveKind({ moveType: 'entry', hasReconciledReceivableOrPayableLine: false }),
    ).toBeNull();
    expect(
      getF10MoveKind({ moveType: 'out_invoice', hasReconciledReceivableOrPayableLine: false }),
    ).toBe('transaction');
    expect(
      getF10MoveKind({ moveType: 'out_receipt', hasReconciledReceivableOrPayableLine: false }),
    ).toBe('transaction');
    expect(
      getF10MoveKind({ moveType: 'in_receipt', hasReconciledReceivableOrPayableLine: false }),
    ).toBeNull();
  });
});

describe('partner decisions (res_partner.py:39-233)', () => {
  test('PDP membership needs the PDP proxy and scheme 0225', () => {
    expect(isPdpPartner({ proxyType: 'pdp', routingScheme: '0225' })).toBe(true);
    expect(isPdpPartner({ proxyType: 'pdp', routingScheme: '0002' })).toBe(false);
    expect(isPdpPartner({ proxyType: 'peppol', routingScheme: '0225' })).toBe(false);
  });

  test('the display verification state is prefixed by the channel', () => {
    expect(getPdpDisplayVerificationState(null, true)).toBeNull();
    expect(getPdpDisplayVerificationState('not_verified', true)).toBe('not_verified');
    expect(getPdpDisplayVerificationState('valid', true)).toBe('pdp_valid');
    expect(getPdpDisplayVerificationState('valid', false)).toBe('peppol_valid');
    expect(getPdpDisplayVerificationState('not_valid_format', true)).toBe('pdp_not_valid_format');
  });

  test('B2C means no SIREN', () => {
    expect(isB2c(true)).toBe(false);
    expect(isB2c(false)).toBe(true);
  });

  test('suggested formats', () => {
    expect(
      getSuggestedInvoiceEdiFormat({
        countryCode: 'FR',
        displayVerificationState: 'pdp_valid',
        fallback: 'x',
      }),
    ).toBe('ubl_21_fr');
    expect(
      getSuggestedInvoiceEdiFormat({
        countryCode: 'FR',
        displayVerificationState: 'peppol_valid',
        fallback: 'x',
      }),
    ).toBe('ubl_bis3');
    expect(
      getSuggestedInvoiceEdiFormat({
        countryCode: 'FR',
        displayVerificationState: 'pdp_not_valid',
        fallback: 'x',
      }),
    ).toBe('x');
    expect(
      getSuggestedInvoiceEdiFormat({
        countryCode: 'BE',
        displayVerificationState: 'pdp_valid',
        fallback: 'x',
      }),
    ).toBe('x');
    expect(getSuggestedPeppolEdiFormat(true, 'x')).toBe('ubl_21_fr');
    expect(getSuggestedPeppolEdiFormat(false, 'x')).toBe('x');
  });

  test('the 0225 scheme is verified against the annuaire, others against Peppol', () => {
    expect(getVerificationChannel('0225:968515759')).toBe('pdp');
    expect(getVerificationChannel('0225:968515759'.toLowerCase())).toBe('pdp');
    expect(getVerificationChannel('0208:0239843188')).toBe('peppol');
  });

  test('annuaire verification state and B2G marker', () => {
    expect(
      getAnnuaireVerificationState({
        ediIdentification: null,
        invoiceEdiFormat: 'ubl_21_fr',
        hasPartner: false,
      }),
    ).toEqual({ state: 'not_verified', markB2g: false });
    expect(
      getAnnuaireVerificationState({
        ediIdentification: '0225:1',
        invoiceEdiFormat: 'ubl_bis3',
        hasPartner: false,
      }),
    ).toEqual({ state: 'not_valid_format', markB2g: false });
    expect(
      getAnnuaireVerificationState({
        ediIdentification: '0225:1',
        invoiceEdiFormat: 'ubl_21_fr',
        participantInfo: { inAnnuaire: true },
        hasPartner: false,
      }),
    ).toEqual({ state: 'valid', markB2g: false });
    expect(
      getAnnuaireVerificationState({
        ediIdentification: '0225:1',
        invoiceEdiFormat: 'ubl_21_fr',
        participantInfo: { inAnnuaire: true, b2g: true },
        hasPartner: true,
      }),
    ).toEqual({ state: 'valid', markB2g: true });
    expect(
      getAnnuaireVerificationState({
        ediIdentification: '0225:1',
        invoiceEdiFormat: 'ubl_21_fr',
        participantInfo: { inAnnuaire: false },
        hasPartner: true,
      }),
    ).toEqual({ state: 'not_valid', markB2g: false });
  });

  test('the peppol sending method label is renamed in French terminology', () => {
    const selection = [
      ['email', 'Email'],
      ['peppol', 'by Peppol'],
    ] as const;
    expect(
      renameInvoiceSendingMethodSelection({
        selection,
        studio: false,
        usesFrenchTerminology: true,
      }),
    ).toEqual([
      ['email', 'Email'],
      ['peppol', 'by the Approved Platform'],
    ]);
    expect(
      renameInvoiceSendingMethodSelection({ selection, studio: true, usesFrenchTerminology: true }),
    ).toEqual(selection);
    expect(
      renameInvoiceSendingMethodSelection({
        selection,
        studio: false,
        usesFrenchTerminology: false,
      }),
    ).toEqual(selection);
  });

  test('only 0225-endpoint partners may send through the PDP', () => {
    expect(
      getInvalidPdpSendPartners([
        { invoiceSendingMethod: 'peppol', isPdp: true, invoiceEdiFormat: 'ubl_bis3' },
        { invoiceSendingMethod: 'peppol', isPdp: true, invoiceEdiFormat: 'ubl_21_fr' },
        { invoiceSendingMethod: 'email', isPdp: true, invoiceEdiFormat: 'ubl_bis3' },
        { invoiceSendingMethod: 'peppol', isPdp: false, invoiceEdiFormat: 'ubl_bis3' },
      ]),
    ).toBe(1);
  });
});
