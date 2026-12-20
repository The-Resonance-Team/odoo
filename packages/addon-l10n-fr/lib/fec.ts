/**
 * FEC (Fichier des Écritures Comptables) export decisions.
 *
 * Ported from addons/l10n_fr_account/wizard/account_fr_fec_export_wizard.py
 * (Odoo 20): the export-type onchange (:29-32), the base domain (:34-41), the
 * company legal data (:79-96), the header (:100-119), the initial-balance
 * merge (:193-208), the trailing-newline rule (:360-378) and the
 * lock-date/filename result (:382-405).
 *
 * The SQL queries, cursor handling, batching and the actual file write stay
 * with the ledger. Pure row text helpers live in ./fec-format and the row
 * builders in ./fec-rows.
 */
import { isValidSiren } from './validation';
import { fecBalanceAmounts, formatFecRow } from './fec-format';

export type FecExportType = 'official' | 'nonofficial';

/** `export_type` selection (:22-25). */
export const FEC_EXPORT_TYPE_DEFAULT: FecExportType = 'official';

/** The 18 header columns, in order (:100-119). */
export const FEC_HEADER = [
  'JournalCode',
  'JournalLib',
  'EcritureNum',
  'EcritureDate',
  'CompteNum',
  'CompteLib',
  'CompAuxNum',
  'CompAuxLib',
  'PieceRef',
  'PieceDate',
  'EcritureLib',
  'Debit',
  'Credit',
  'EcritureLet',
  'DateLet',
  'ValidDate',
  'Montantdevise',
  'Idevise',
] as const;

/** One Odoo domain term; the ORM itself is not ported. */
export type FecDomainTerm = readonly [string, string, unknown];

export interface FecBaseDomainInput {
  /** `company._accessible_branches().ids`. */
  readonly companyIds: readonly number[];
  readonly exportType: FecExportType;
  readonly excludedJournalIds: readonly number[];
}

/** `_get_base_domain` (:34-41), including the tuple conversion of the ids. */
export function fecBaseDomain(input: FecBaseDomainInput): FecDomainTerm[] {
  const domain: FecDomainTerm[] = [
    ['company_id', 'in', [...input.companyIds]],
    ['balance', '!=', 0.0],
  ];
  if (input.exportType === 'official') domain.push(['parent_state', '=', 'posted']);
  if (input.excludedJournalIds.length > 0) {
    domain.push(['journal_id', 'not in', [...input.excludedJournalIds]]);
  }
  return domain;
}

/** `_onchange_export_file` (:29-32). */
export function fecExportTypeAfterTestToggle(
  current: FecExportType,
  testFile: boolean,
): FecExportType {
  return testFile ? current : 'official';
}

export interface FecCompanyLegalInput {
  readonly hasVat: boolean;
  /** `'DOM-TOM' in account_fiscal_country_id.country_group_codes`. */
  readonly isDomTom: boolean;
  readonly countryCode: string | null | undefined;
  readonly vat: string | null | undefined;
}

/**
 * `_get_company_legal_data` (:79-96): empty without VAT or for DOM-TOM, the
 * SIREN part of a French VAT when it is a valid SIREN, otherwise the full VAT.
 */
export function fecCompanyLegalData(input: FecCompanyLegalInput): string {
  if (!input.hasVat || input.isDomTom) return '';
  const vat = input.vat ?? '';
  if (input.countryCode === 'FR' && vat.length >= 13 && isValidSiren(vat.slice(4, 13))) {
    return vat.slice(4, 13);
  }
  return vat;
}

export interface FecFilenameInput {
  readonly companyLegalData: string;
  /** `date_to` as YYYY-MM-DD. */
  readonly dateTo: string;
  readonly exportType: FecExportType;
}

/** `generate_fec`'s filename (:391-402). */
export function fecFilename(input: FecFilenameInput): string {
  const endDate = input.dateTo.replace(/-/g, '');
  const suffix = input.exportType === 'nonofficial' ? '-NONOFFICIAL' : '';
  return `${input.companyLegalData}FEC${endDate}${suffix}.txt`;
}

export interface FecLockDatePlanInput {
  readonly testFile: boolean;
  /** `company.fiscalyear_lock_date` as YYYY-MM-DD or null. */
  readonly currentLockDate: string | null | undefined;
  readonly dateTo: string;
}

/** The lock-date write of `generate_fec` (:396-399): the new date, or null for no write. */
export function fecLockDatePlan(input: FecLockDatePlanInput): string | null {
  if (input.testFile) return null;
  if (input.currentLockDate && input.currentLockDate >= input.dateTo) return null;
  return input.dateTo;
}

export interface FecInitialBalanceMergeInput {
  /** The initial-balance line's net amount for the unaffected-earnings account. */
  readonly accountAmount: number;
  /** The prior-year profit/loss (`_do_query_unaffected_earnings`). */
  readonly unaffectedEarningsAmount: number;
}

/**
 * The merge of the unaffected earnings into the first initial-balance line
 * (:193-208): returns the Debit/Credit pair, or null when Odoo skips the line
 * because the merged amount is zero at two decimals.
 *
 * Odoo writes the merged amount with `str(float).replace('.', ',')` rather
 * than the to_char format (:204, :208); this port keeps the formatted pair and
 * records that detail as a gap in docs/diff/l10n-fr.md.
 */
export function fecInitialBalanceMerge(
  input: FecInitialBalanceMergeInput,
): { debit: string; credit: string } | null {
  const amount = input.accountAmount + input.unaffectedEarningsAmount;
  if (Math.abs(amount) < 0.005) return null;
  return fecBalanceAmounts(amount);
}

/** The FEC header row, already CRLF-terminated (:135-136). */
export function fecHeaderRow(): string {
  return formatFecRow(FEC_HEADER);
}
