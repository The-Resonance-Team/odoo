import { describe, expect, test } from 'bun:test';

import {
  ZATCA_VALIDATED_DOCUMENT_ERROR,
  buttonDraftRefusal,
  documentContentSource,
  eligibleInvoice,
  icvOnboardingPlan,
  isLegal,
  isTestDocument,
  phase2Applicable,
  prepareTaxLinesDecision,
  qrCodeAllowed,
  saEdiProductionApplicable,
  saEdiTestingApplicable,
  showResetToDraftButton,
} from '@odoo/addon-l10n-sa-edi';

// Ported from odoo-old/addons/l10n_sa_edi/models/account_move.py,
// account_move_send.py, zatca_mixin.py and account_journal.py.

describe('phase 2 and send applicability (account_move.py:36-39, account_move_send.py:32-37)', () => {
  const phase2 = {
    phase1Applicable: true,
    isSaleDocument: true,
    state: 'posted',
    journalReady: true,
    hasDocument: true,
    checkDocument: true,
  };

  test('all conditions are required', () => {
    expect(phase2Applicable(phase2)).toBe(true);
    expect(phase2Applicable({ ...phase2, state: 'draft' })).toBe(false);
    expect(phase2Applicable({ ...phase2, journalReady: false })).toBe(false);
    expect(phase2Applicable({ ...phase2, hasDocument: false })).toBe(false);
    expect(phase2Applicable({ ...phase2, hasDocument: false, checkDocument: false })).toBe(true);
  });

  test('testing outside production, production in prod, never for accepted documents', () => {
    const state = { phase2: true, apiMode: 'sandbox', ediState: 'to_send', invoiceType: 'tax' };
    expect(saEdiTestingApplicable(state)).toBe(true);
    expect(saEdiProductionApplicable(state)).toBe(false);
    expect(saEdiTestingApplicable({ ...state, apiMode: 'prod' })).toBe(false);
    expect(saEdiProductionApplicable({ ...state, apiMode: 'prod' })).toBe(true);
    expect(saEdiTestingApplicable({ ...state, ediState: 'accepted' })).toBe(false);
    expect(saEdiTestingApplicable({ ...state, invoiceType: null })).toBe(false);
  });
});

describe('move-level decisions', () => {
  test('an eligible invoice has a confirmation datetime and a Saudi country', () => {
    expect(
      eligibleInvoice({ isInvoice: true, confirmationDatetime: new Date(), countryCode: 'SA' }),
    ).toBe(true);
    expect(
      eligibleInvoice({ isInvoice: true, confirmationDatetime: null, countryCode: 'SA' }),
    ).toBe(false);
    expect(
      eligibleInvoice({ isInvoice: false, confirmationDatetime: new Date(), countryCode: 'SA' }),
    ).toBe(false);
  });

  test('legality extends the base result with an accepted ZATCA document', () => {
    expect(
      isLegal({ baseResult: true, companyCountryCode: 'SA', hasDocument: false, ediState: null }),
    ).toBe(true);
    expect(
      isLegal({
        baseResult: false,
        companyCountryCode: 'SA',
        hasDocument: true,
        ediState: 'accepted',
      }),
    ).toBe(true);
    expect(
      isLegal({
        baseResult: false,
        companyCountryCode: 'SA',
        hasDocument: true,
        ediState: 'warning',
      }),
    ).toBe(true);
    expect(
      isLegal({
        baseResult: false,
        companyCountryCode: 'SA',
        hasDocument: true,
        ediState: 'rejected',
      }),
    ).toBe(false);
  });

  test('reset to draft is hidden in production once chained, and when not in chain', () => {
    expect(
      showResetToDraftButton({ chainIndex: 0, isProduction: false, documentInChain: false }),
    ).toBe(true);
    expect(
      showResetToDraftButton({ chainIndex: 1, isProduction: true, documentInChain: true }),
    ).toBe(false);
    expect(
      showResetToDraftButton({ chainIndex: 1, isProduction: false, documentInChain: false }),
    ).toBe(false);
    expect(
      showResetToDraftButton({ chainIndex: 1, isProduction: false, documentInChain: true }),
    ).toBe(true);
  });

  test('a validated production document refuses a reset', () => {
    expect(buttonDraftRefusal(true)).toBe(ZATCA_VALIDATED_DOCUMENT_ERROR);
    expect(buttonDraftRefusal(false)).toBeNull();
  });

  test('tax correction is skipped for a final Saudi invoice with downpayment lines', () => {
    expect(
      prepareTaxLinesDecision({
        countryCode: 'SA',
        isDownpayment: false,
        hasDownpaymentLines: true,
      }),
    ).toBe('skip');
    expect(
      prepareTaxLinesDecision({
        countryCode: 'SA',
        isDownpayment: true,
        hasDownpaymentLines: true,
      }),
    ).toBe('default');
    expect(
      prepareTaxLinesDecision({
        countryCode: 'DE',
        isDownpayment: false,
        hasDownpaymentLines: true,
      }),
    ).toBe('default');
  });
});

describe('misc document decisions', () => {
  test('content comes from the attachment only once accepted', () => {
    expect(documentContentSource({ state: 'accepted', hasAttachment: true })).toBe('attachment');
    expect(documentContentSource({ state: 'warning', hasAttachment: true })).toBe('attachment');
    expect(documentContentSource({ state: 'accepted', hasAttachment: false })).toBe('generated');
    expect(documentContentSource({ state: 'rejected', hasAttachment: true })).toBe('generated');
  });

  test('a rejected document has no QR code', () => {
    expect(qrCodeAllowed('rejected')).toBe(false);
    expect(qrCodeAllowed('accepted')).toBe(true);
    expect(qrCodeAllowed(null)).toBe(true);
  });

  test('a document is a test document when every log is a test log', () => {
    expect(isTestDocument([])).toBe(true);
    expect(isTestDocument([true, true])).toBe(true);
    expect(isTestDocument([true, false])).toBe(false);
  });

  test('onboarding resets an existing chain or creates one', () => {
    expect(icvOnboardingPlan(true)).toEqual({
      resetSequence: true,
      createSequence: false,
      message: 'Journal re-onboarded with ZATCA successfully',
    });
    expect(icvOnboardingPlan(false)).toEqual({
      resetSequence: false,
      createSequence: true,
      message: 'Journal onboarded with ZATCA successfully',
    });
  });
});
