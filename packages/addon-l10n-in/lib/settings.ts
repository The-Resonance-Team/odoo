// Settings and wizard decisions of Odoo 20's l10n_in
// (res_config_settings.py, account_payment_register.py, account_move_reversal.py
// and the report handler). ORM writes and actions stay out of scope.

/**
 * `_get_onboarding_action_data` (account_journal.py:20-26): the e-invoicing
 * onboarding action is suppressed for an Indian company that is not a regular
 * GST taxpayer; otherwise the standard action applies.
 */
export function onboardingActionDecision(input: {
  readonly countryCode: string | null;
  readonly registrationType: 'regular' | 'composition' | null;
}): 'suppressed' | 'standard' {
  return input.countryCode === 'IN' && input.registrationType !== 'regular'
    ? 'suppressed'
    : 'standard';
}

/** `get_values` GSP fallback (res_config_settings.py:173-182): BVM for a first-time setup, Tera otherwise. */
export function gspProvider(input: {
  readonly stored: string | null | undefined;
  readonly firstTimeSetup: boolean;
}): 'bvm' | 'tera' {
  if (input.stored) return input.stored as 'bvm' | 'tera';
  return input.firstTimeSetup ? 'bvm' : 'tera';
}

/**
 * `_l10n_in_is_first_time_setup` (res_config_settings.py:156-171): no Indian
 * company has any of the token-validity fields set. Without those fields on the
 * company model Odoo always says first time.
 */
export function isFirstTimeSetup(input: {
  readonly hasValidityFields: boolean;
  readonly configuredCompanyCount: number;
}): boolean {
  return input.hasValidityFields ? input.configuredCompanyCount === 0 : true;
}

/** `l10n_in_edi_buy_iap` guard (res_config_settings.py:117-136). */
export function ediBuyCreditsAllowed(input: {
  readonly productionEnv: boolean;
  readonly moduleEdi: boolean;
  readonly moduleEwaybill: boolean;
  readonly gstinStatusFeature: boolean;
  readonly gstEfilingFeature: boolean;
}): boolean {
  return (
    input.productionEnv &&
    (input.moduleEdi || input.moduleEwaybill || input.gstinStatusFeature || input.gstEfilingFeature)
  );
}

/**
 * `set_values` feature propagation (res_config_settings.py:83-107): the columns
 * to set for the active company. The reports module is implied by the three
 * report features. Null for a non-Indian company.
 */
export function inFeatureColumns(input: {
  readonly countryCode: string | null;
  readonly moduleReports: boolean;
  readonly fetchVendorEdi: boolean;
  readonly gstEfiling: boolean;
  readonly enetVendorBatchPayment: boolean;
  readonly moduleEdi: boolean;
  readonly moduleEwaybill: boolean;
}): { readonly reportsModule: boolean; readonly columns: readonly string[] } | null {
  if (input.countryCode !== 'IN') return null;
  const reportsModule =
    input.moduleReports || input.fetchVendorEdi || input.gstEfiling || input.enetVendorBatchPayment;
  const columns: string[] = [];
  for (const [column, enabled] of [
    ['l10n_in_fetch_vendor_edi_feature', input.fetchVendorEdi],
    ['l10n_in_gst_efiling_feature', input.gstEfiling],
    ['l10n_in_enet_vendor_batch_payment_feature', input.enetVendorBatchPayment],
  ] as const) {
    if (enabled) columns.push(column);
  }
  if (input.moduleEdi) columns.push('l10n_in_edi_feature');
  if (input.moduleEwaybill) columns.push('l10n_in_ewaybill_feature');
  return { reportsModule, columns };
}

/**
 * `account.payment.register.default_get` (account_payment_register.py:8-25):
 * for an Indian company, group payments switch to 'payment' and a single
 * 'withhold_pay' becomes 'withhold'. Returns the current value when untouched.
 */
export function paymentRegisterWithhold(input: {
  readonly countryCode: string | null;
  readonly hasWithholdField: boolean;
  readonly moveCount: number;
  readonly current: string | null | undefined;
}): string | null | undefined {
  if (input.countryCode !== 'IN' || !input.hasWithholdField) return input.current;
  if (input.moveCount > 1) return 'payment';
  if (input.current === 'withhold_pay') return 'withhold';
  return input.current;
}

/**
 * `_compute_journal_id` (account_payment_register.py:26-32): a 'withhold'
 * payment in an Indian company uses the company's TDS journal when set.
 * `undefined` means Odoo keeps the standard journal.
 */
export function withholdingJournalId(input: {
  readonly countryCode: string | null;
  readonly withhold: string | null | undefined;
  readonly withholdingJournalId: number | null;
}): number | undefined {
  if (
    input.countryCode === 'IN' &&
    input.withhold === 'withhold' &&
    input.withholdingJournalId !== null
  ) {
    return input.withholdingJournalId;
  }
  return undefined;
}

/** `l10n_in_show_adjustment_type` (account_move_reversal.py:18-24). */
export function showAdjustmentType(input: {
  readonly countryCode: string | null;
  readonly moveTypes: readonly string[];
}): boolean {
  return (
    input.countryCode === 'IN' &&
    input.moveTypes.length > 0 &&
    input.moveTypes.every((moveType) => moveType === 'out_invoice')
  );
}

/**
 * `_prepare_default_reversal` (account_move_reversal.py:25-31): the adjustment
 * type is copied to the reversal values for an Indian customer invoice only.
 */
export function reversalAdjustmentType(input: {
  readonly countryCode: string | null;
  readonly moveType: string;
  readonly adjustmentType: string;
}): string | null {
  return input.countryCode === 'IN' && input.moveType === 'out_invoice'
    ? input.adjustmentType
    : null;
}

/**
 * `_compute_l10n_in_adjustment_type` (account_invoice.py:332-343): customer
 * refunds and debit notes are 'standard' adjustments; every other move leaves
 * the field empty (null).
 */
export function adjustmentTypeForMove(input: {
  readonly countryCode: string | null;
  readonly moveType: string;
  readonly hasDebitOrigin: boolean;
}): 'standard' | null {
  if (
    input.countryCode === 'IN' &&
    (input.moveType === 'out_refund' || (input.moveType === 'out_invoice' && input.hasDebitOrigin))
  ) {
    return 'standard';
  }
  return null;
}

/**
 * `_init_options_buttons` (l10n_in_report_handler.py:6-17): on the generic tax
 * report, an Indian company without a root report loses the 'Returns' button.
 */
export function filterReportButtons<B extends { readonly action?: string }>(input: {
  readonly countryCode: string | null;
  readonly isGenericReport: boolean;
  readonly hasRootReport: boolean;
  readonly buttons: readonly B[];
}): readonly B[] {
  if (input.countryCode !== 'IN' || !input.isGenericReport || input.hasRootReport) {
    return input.buttons;
  }
  return input.buttons.filter((button) => button.action !== 'action_open_returns');
}
