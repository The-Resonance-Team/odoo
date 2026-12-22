// Pure ZATCA posting-alert validators.
// Source: odoo-old/addons/l10n_sa_edi/models/account_move.py
//   _l10n_sa_get_alerts :50-156
// and odoo-old/addons/l10n_sa_edi/models/account_move_send.py
//   _get_alerts :15-30

export type AlertLevel = 'danger';

export interface ZatcaAlert {
  readonly key: string;
  readonly message: string;
  readonly level: AlertLevel;
  readonly actionText: string;
  /** Ids of the records the action would open (moves, partners, companies, journals). */
  readonly recordIds: readonly number[];
}

export interface AlertLineRef {
  readonly id: number;
  readonly displayType: string;
  /** `product_id.type`; a combo product does not require a tax. */
  readonly productType?: string | null;
  readonly hasTaxes: boolean;
  readonly taxExemptionReasonCodes?: readonly (string | null | undefined)[];
}

export interface AlertMoveRef {
  readonly id: number;
  readonly companyId: number;
  readonly journalId: number;
  readonly countryCode?: string | null;
  readonly state: string;
  readonly isSaleDocument: boolean;
  readonly phase2Applicable: boolean;
  readonly commercialPartnerId: number;
  readonly commercialPartnerIsCompanyPartner: boolean;
  readonly productLines: readonly AlertLineRef[];
  readonly invoiceDate?: string | null;
  /** Today in Asia/Riyadh, as YYYY-MM-DD. */
  readonly todayRiyadh: string;
  readonly showReason: boolean;
  readonly reason?: string | null;
  readonly hasBillingReference: boolean;
  readonly invoiceType?: string | null;
  readonly transactionTypeCodes: readonly string[];
  readonly supplyEndDate?: string | null;
  readonly deliveryDate?: string | null;
  readonly commercialPartner: {
    readonly scheme?: string | null;
    readonly number?: string | null;
    readonly vat?: string | null;
  };
  readonly journalReady: boolean;
  readonly companyHasPrivateKey: boolean;
  readonly companyOrganizationUnitValid: boolean;
}

const MESSAGES = {
  companyVatInvalid:
    "The company VAT identification must contain 15 digits, with the first and last digits being '3' as per the BR-KSA-39 and BR-KSA-40 of ZATCA KSA business rule.",
  invalidPartner: 'Invoice cannot be posted as the Supplier and Buyer are the same.',
  noTaxLines: 'Invoice lines need at least one tax. Please input it and try again.',
  invalidDateMoves:
    'Please set the Invoice Date to be either less than or equal to today as per the Asia/Riyadh time zone, since ZATCA does not allow future-dated invoicing.',
  emptyReasonMoves:
    "Please make sure the 'ZATCA Reason' for the issuance of the Credit/Debit Note is specified.",
  invalidRefMoves:
    "Please make sure the 'Customer Reference' contains the sequential number of the original invoice(s) that the Credit/Debit Note is related to.",
  emptySupplyEndDate:
    "To issue the selected Invoice and Transaction Type, please fill in the 'Supply End Date' by going to Other Info > Supply End Date.",
  invalidSupplyEndDate: 'Supply Date cannot be greater than the Supply End Date. Please adapt it.',
  journalsNotOnboarded: 'The Journals are not onboarded yet. Please onboard them and try again.',
  companyKeyInvalid:
    'No Private Key was generated for these companies. A Private Key is mandatory in order to generate Certificate Signing Requests (CSR).',
  invalidSchemeCustomers:
    'Please set the Identification Scheme as National ID and Identification Number as the respective number on the Customer, as the Tax Exemption Reason is set either as VATEX-SA-HEA or VATEX-SA-EDU',
  emptyVatCustomers:
    'Please set the VAT Number as the Identification Scheme is Tax Identification Number',
} as const;

function distinct(values: readonly number[]): number[] {
  return [...new Set(values)];
}

/**
 * _l10n_sa_get_alerts (account_move.py:50-156): one alert per failing rule,
 * in Odoo's insertion order. The ORM recordset unions become id lists, and
 * the action recordsets are reduced to the ids they open.
 */
export function collectZatcaAlerts(moves: readonly AlertMoveRef[]): ZatcaAlert[] {
  const alerts: ZatcaAlert[] = [];

  const invalidCompanies = distinct(
    moves
      .filter(
        (move) =>
          move.countryCode === 'SA' &&
          move.state === 'posted' &&
          move.isSaleDocument &&
          !move.companyOrganizationUnitValid,
      )
      .map((move) => move.companyId),
  );
  if (invalidCompanies.length) {
    alerts.push({
      key: 'l10n_sa_edi_company_vat_invalid',
      message: MESSAGES.companyVatInvalid,
      level: 'danger',
      actionText: 'View Companies',
      recordIds: invalidCompanies,
    });
  }

  const ediMoves = moves.filter((move) => move.phase2Applicable);
  const invalidMoves: Record<string, number[]> = {
    l10n_sa_edi_invalid_partner: [],
    l10n_sa_edi_no_tax_lines: [],
    l10n_sa_edi_invalid_date_moves: [],
    l10n_sa_edi_empty_reason_moves: [],
    l10n_sa_edi_invalid_ref_moves: [],
    l10n_sa_edi_empty_supply_end_date: [],
    l10n_sa_edi_invalid_supply_end_date: [],
  };
  const schemePartnerIds: number[] = [];
  const emptyVatPartnerIds: number[] = [];

  for (const move of ediMoves) {
    if (move.commercialPartnerIsCompanyPartner) {
      invalidMoves.l10n_sa_edi_invalid_partner.push(move.id);
    }
    const invalidLines = move.productLines.filter(
      (line) => line.displayType === 'product' && line.productType !== 'combo' && !line.hasTaxes,
    );
    if (invalidLines.length) {
      // Odoo unions invalid_lines.move_id, not the lines themselves.
      invalidMoves.l10n_sa_edi_no_tax_lines.push(move.id);
    }
    if (move.invoiceDate && move.invoiceDate > move.todayRiyadh) {
      invalidMoves.l10n_sa_edi_invalid_date_moves.push(move.id);
    }
    if (move.showReason && !move.reason) {
      invalidMoves.l10n_sa_edi_empty_reason_moves.push(move.id);
    }
    if (move.showReason && !move.hasBillingReference) {
      invalidMoves.l10n_sa_edi_invalid_ref_moves.push(move.id);
    }
    if (
      move.invoiceType === 'simplified' &&
      move.transactionTypeCodes.includes('summary') &&
      !move.supplyEndDate
    ) {
      invalidMoves.l10n_sa_edi_empty_supply_end_date.push(move.id);
    }
    if (move.supplyEndDate && move.deliveryDate && move.supplyEndDate < move.deliveryDate) {
      invalidMoves.l10n_sa_edi_invalid_supply_end_date.push(move.id);
    }
    const hasSpecialExemption = move.productLines.some((line) =>
      (line.taxExemptionReasonCodes ?? []).some(
        (code) => code === 'VATEX-SA-HEA' || code === 'VATEX-SA-EDU',
      ),
    );
    if (
      hasSpecialExemption &&
      (move.commercialPartner.scheme !== 'NAT' || !move.commercialPartner.number)
    ) {
      schemePartnerIds.push(move.commercialPartnerId);
    }
    if (move.commercialPartner.scheme === 'TIN' && !move.commercialPartner.vat) {
      emptyVatPartnerIds.push(move.commercialPartnerId);
    }
  }

  const moveAlerts: Record<string, { message: string }> = {
    l10n_sa_edi_invalid_partner: { message: MESSAGES.invalidPartner },
    l10n_sa_edi_no_tax_lines: { message: MESSAGES.noTaxLines },
    l10n_sa_edi_invalid_date_moves: { message: MESSAGES.invalidDateMoves },
    l10n_sa_edi_empty_reason_moves: { message: MESSAGES.emptyReasonMoves },
    l10n_sa_edi_invalid_ref_moves: { message: MESSAGES.invalidRefMoves },
    l10n_sa_edi_empty_supply_end_date: { message: MESSAGES.emptySupplyEndDate },
    l10n_sa_edi_invalid_supply_end_date: { message: MESSAGES.invalidSupplyEndDate },
  };
  for (const [key, ids] of Object.entries(invalidMoves)) {
    if (!ids.length) {
      continue;
    }
    alerts.push({
      key,
      message: moveAlerts[key].message,
      level: 'danger',
      actionText: 'View Invoices',
      recordIds: distinct(ids),
    });
  }

  const notOnboardedJournalIds = distinct(
    ediMoves.filter((move) => !move.journalReady).map((move) => move.journalId),
  );
  if (notOnboardedJournalIds.length) {
    alerts.push({
      key: 'l10n_sa_edi_journals_not_onboarded',
      message: MESSAGES.journalsNotOnboarded,
      level: 'danger',
      actionText: 'View Journals',
      recordIds: notOnboardedJournalIds,
    });
  }

  const keyMissingCompanyIds = distinct(
    ediMoves.filter((move) => !move.companyHasPrivateKey).map((move) => move.companyId),
  );
  if (keyMissingCompanyIds.length) {
    alerts.push({
      key: 'l10n_sa_edi_company_key_invalid',
      message: MESSAGES.companyKeyInvalid,
      level: 'danger',
      actionText: 'View Companies',
      recordIds: keyMissingCompanyIds,
    });
  }

  if (schemePartnerIds.length) {
    alerts.push({
      key: 'l10n_sa_edi_invalid_scheme_customers',
      message: MESSAGES.invalidSchemeCustomers,
      level: 'danger',
      actionText: 'View Partners',
      recordIds: distinct(schemePartnerIds),
    });
  }
  if (emptyVatPartnerIds.length) {
    alerts.push({
      key: 'l10n_sa_edi_empty_vat_customers',
      message: MESSAGES.emptyVatCustomers,
      level: 'danger',
      actionText: 'View Partners',
      recordIds: distinct(emptyVatPartnerIds),
    });
  }

  return alerts;
}

/**
 * _get_alerts (account_move_send.py:15-30): the export transaction type is
 * not permitted with the simplified invoice type.
 */
export function exportSimplifiedAlert(input: {
  readonly hasSaEdi: boolean;
  readonly invoiceType: string | null | undefined;
  readonly transactionTypeCodes: readonly string[];
  readonly moveIds: readonly number[];
}): ZatcaAlert | null {
  if (
    !input.hasSaEdi ||
    input.invoiceType !== 'simplified' ||
    !input.transactionTypeCodes.includes('export')
  ) {
    return null;
  }
  return {
    key: 'l10n_sa_edi_invalid_invoice_type',
    message:
      'Export Transaction Type with the Simplified Invoice Type is not permitted as per ZATCA rules.',
    level: 'danger',
    actionText: 'View Invoices',
    recordIds: [...input.moveIds],
  };
}
