import { describe, expect, test } from 'bun:test';

import {
  adjustmentTypeForMove,
  ediBuyCreditsAllowed,
  filterReportButtons,
  gspProvider,
  inFeatureColumns,
  isFirstTimeSetup,
  onboardingActionDecision,
  paymentRegisterWithhold,
  reversalAdjustmentType,
  showAdjustmentType,
  withholdingJournalId,
} from '@odoo/addon-l10n-in';

describe('GSP settings defaults', () => {
  test('stored provider wins, first-time setup defaults to BVM and later to Tera', () => {
    expect(gspProvider({ stored: 'tera', firstTimeSetup: true })).toBe('tera');
    expect(gspProvider({ stored: null, firstTimeSetup: true })).toBe('bvm');
    expect(gspProvider({ stored: undefined, firstTimeSetup: false })).toBe('tera');
  });

  test('first-time setup depends on the token validity fields', () => {
    expect(isFirstTimeSetup({ hasValidityFields: true, configuredCompanyCount: 0 })).toBe(true);
    expect(isFirstTimeSetup({ hasValidityFields: true, configuredCompanyCount: 2 })).toBe(false);
    expect(isFirstTimeSetup({ hasValidityFields: false, configuredCompanyCount: 2 })).toBe(true);
  });

  test('buying credits needs production and at least one enabled service', () => {
    const base = {
      productionEnv: true,
      moduleEdi: false,
      moduleEwaybill: false,
      gstinStatusFeature: false,
      gstEfilingFeature: false,
    };
    expect(ediBuyCreditsAllowed(base)).toBe(false);
    expect(ediBuyCreditsAllowed({ ...base, gstinStatusFeature: true })).toBe(true);
    expect(ediBuyCreditsAllowed({ ...base, productionEnv: false, moduleEdi: true })).toBe(false);
  });
});

describe('journal onboarding action', () => {
  test('suppressed only for an Indian company that is not a regular GST taxpayer', () => {
    expect(onboardingActionDecision({ countryCode: 'IN', registrationType: 'regular' })).toBe(
      'standard',
    );
    expect(onboardingActionDecision({ countryCode: 'IN', registrationType: 'composition' })).toBe(
      'suppressed',
    );
    expect(onboardingActionDecision({ countryCode: 'IN', registrationType: null })).toBe(
      'suppressed',
    );
    expect(onboardingActionDecision({ countryCode: 'US', registrationType: null })).toBe(
      'standard',
    );
  });
});

describe('settings feature propagation', () => {
  test('the reports module is implied by a report feature', () => {
    const base = {
      countryCode: 'IN',
      moduleReports: false,
      fetchVendorEdi: false,
      gstEfiling: false,
      enetVendorBatchPayment: false,
      moduleEdi: false,
      moduleEwaybill: false,
    };
    expect(inFeatureColumns(base)).toEqual({ reportsModule: false, columns: [] });
    expect(inFeatureColumns({ ...base, gstEfiling: true })).toEqual({
      reportsModule: true,
      columns: ['l10n_in_gst_efiling_feature'],
    });
    expect(inFeatureColumns({ ...base, moduleEdi: true, moduleEwaybill: true })).toEqual({
      reportsModule: false,
      columns: ['l10n_in_edi_feature', 'l10n_in_ewaybill_feature'],
    });
    expect(inFeatureColumns({ ...base, countryCode: 'US' })).toBe(null);
  });
});

describe('payment register withholding', () => {
  test('group payments switch to payment, single withhold-and-pay to withhold', () => {
    expect(
      paymentRegisterWithhold({
        countryCode: 'IN',
        hasWithholdField: true,
        moveCount: 2,
        current: 'withhold_pay',
      }),
    ).toBe('payment');
    expect(
      paymentRegisterWithhold({
        countryCode: 'IN',
        hasWithholdField: true,
        moveCount: 1,
        current: 'withhold_pay',
      }),
    ).toBe('withhold');
    expect(
      paymentRegisterWithhold({
        countryCode: 'IN',
        hasWithholdField: true,
        moveCount: 1,
        current: 'payment',
      }),
    ).toBe('payment');
    expect(
      paymentRegisterWithhold({
        countryCode: 'US',
        hasWithholdField: true,
        moveCount: 2,
        current: 'withhold_pay',
      }),
    ).toBe('withhold_pay');
    expect(
      paymentRegisterWithhold({
        countryCode: 'IN',
        hasWithholdField: false,
        moveCount: 2,
        current: 'withhold_pay',
      }),
    ).toBe('withhold_pay');
  });

  test('a withhold payment uses the TDS journal when configured', () => {
    expect(
      withholdingJournalId({ countryCode: 'IN', withhold: 'withhold', withholdingJournalId: 5 }),
    ).toBe(5);
    expect(
      withholdingJournalId({ countryCode: 'IN', withhold: 'payment', withholdingJournalId: 5 }),
    ).toBe(undefined);
    expect(
      withholdingJournalId({ countryCode: 'IN', withhold: 'withhold', withholdingJournalId: null }),
    ).toBe(undefined);
    expect(
      withholdingJournalId({ countryCode: 'US', withhold: 'withhold', withholdingJournalId: 5 }),
    ).toBe(undefined);
  });
});

describe('reversal adjustment type', () => {
  test('shown only for Indian customer invoices', () => {
    expect(showAdjustmentType({ countryCode: 'IN', moveTypes: ['out_invoice'] })).toBe(true);
    expect(
      showAdjustmentType({ countryCode: 'IN', moveTypes: ['out_invoice', 'out_refund'] }),
    ).toBe(false);
    expect(showAdjustmentType({ countryCode: 'US', moveTypes: ['out_invoice'] })).toBe(false);
    expect(showAdjustmentType({ countryCode: 'IN', moveTypes: [] })).toBe(false);
  });

  test('copied to the reversal values only for an Indian customer invoice', () => {
    expect(
      reversalAdjustmentType({
        countryCode: 'IN',
        moveType: 'out_invoice',
        adjustmentType: 'price_adjustment',
      }),
    ).toBe('price_adjustment');
    expect(
      reversalAdjustmentType({
        countryCode: 'IN',
        moveType: 'in_invoice',
        adjustmentType: 'price_adjustment',
      }),
    ).toBe(null);
    expect(
      reversalAdjustmentType({
        countryCode: 'US',
        moveType: 'out_invoice',
        adjustmentType: 'price_adjustment',
      }),
    ).toBe(null);
  });

  test('the move adjustment type is standard for refunds and debit notes', () => {
    expect(
      adjustmentTypeForMove({ countryCode: 'IN', moveType: 'out_refund', hasDebitOrigin: false }),
    ).toBe('standard');
    expect(
      adjustmentTypeForMove({ countryCode: 'IN', moveType: 'out_invoice', hasDebitOrigin: true }),
    ).toBe('standard');
    expect(
      adjustmentTypeForMove({ countryCode: 'IN', moveType: 'out_invoice', hasDebitOrigin: false }),
    ).toBe(null);
    expect(
      adjustmentTypeForMove({ countryCode: 'US', moveType: 'out_refund', hasDebitOrigin: false }),
    ).toBe(null);
  });
});

describe('report buttons', () => {
  const buttons = [
    { action: 'action_open_returns' },
    { action: 'action_other' },
    { action: undefined },
  ];

  test('the Returns button is removed for an Indian generic report without root report', () => {
    expect(
      filterReportButtons({
        countryCode: 'IN',
        isGenericReport: true,
        hasRootReport: false,
        buttons,
      }),
    ).toEqual([{ action: 'action_other' }, { action: undefined }]);
  });

  test('otherwise the buttons are unchanged', () => {
    expect(
      filterReportButtons({
        countryCode: 'US',
        isGenericReport: true,
        hasRootReport: false,
        buttons,
      }),
    ).toBe(buttons);
    expect(
      filterReportButtons({
        countryCode: 'IN',
        isGenericReport: true,
        hasRootReport: true,
        buttons,
      }),
    ).toBe(buttons);
    expect(
      filterReportButtons({
        countryCode: 'IN',
        isGenericReport: false,
        hasRootReport: false,
        buttons,
      }),
    ).toBe(buttons);
  });
});
