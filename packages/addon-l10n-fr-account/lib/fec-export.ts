import { isValidSiren } from './siren';

/**
 * Pure export decisions of the French FEC wizard
 * (odoo-old/addons/l10n_fr_account/wizard/account_fr_fec_export_wizard.py).
 * The SQL streams, cursors and ORM writes are not ported.
 */

/** The wizard's export types (:22-25). */
export type FecExportType = 'official' | 'nonofficial';

/** A search domain term, like an Odoo tuple. */
export type FecDomainTerm = readonly [string, string, unknown];

/**
 * `_get_base_domain` (:34-41): company in the accessible branches, non-zero
 * balance, posted parent state for the official export, and excluded
 * journals. `companyIds` is `res.company._accessible_branches().ids`.
 */
export function fecBaseDomain(input: {
  readonly companyIds: readonly (number | bigint)[];
  readonly exportType: FecExportType;
  readonly excludedJournalIds?: readonly (number | bigint)[];
}): FecDomainTerm[] {
  const domain: FecDomainTerm[] = [
    ['company_id', 'in', [...input.companyIds]],
    ['balance', '!=', 0.0],
  ];
  if (input.exportType === 'official') domain.push(['parent_state', '=', 'posted']);
  if (input.excludedJournalIds && input.excludedJournalIds.length > 0) {
    domain.push(['journal_id', 'not in', [...input.excludedJournalIds]]);
  }
  return domain;
}

/**
 * `_get_company_legal_data` (:79-96): no VAT or a DOM-TOM fiscal country gives
 * ''; a French company whose VAT carries a valid SIREN at `vat[4:13]` gives
 * that SIREN; every other company gives its complete VAT.
 */
export function fecCompanyLegalData(input: {
  readonly hasVat: boolean;
  readonly isDomTom: boolean;
  readonly countryCode: string | null | undefined;
  readonly vat: string | null | undefined;
}): string {
  const vat = input.vat ?? '';
  if (!input.hasVat || input.isDomTom) return '';
  if (input.countryCode === 'FR' && vat.length >= 13 && isValidSiren(vat.slice(4, 13))) {
    return vat.slice(4, 13);
  }
  return vat;
}

/** The '-NONOFFICIAL' suffix of a non-official export (:392-394). */
export function fecExportTypeSuffix(exportType: FecExportType): string {
  return exportType === 'nonofficial' ? '-NONOFFICIAL' : '';
}

/** `{legal_data}FEC{YYYYMMDD}{suffix}.txt` (:391-394, :402). */
export function fecFileName(input: {
  readonly companyLegalData: string;
  readonly dateTo: string;
  readonly exportType: FecExportType;
}): string {
  const endDate = input.dateTo.replace(/-/g, '');
  return `${input.companyLegalData}FEC${endDate}${fecExportTypeSuffix(input.exportType)}.txt`;
}

/**
 * The fiscal-year lock date write (:396-399): outside test mode the company is
 * locked to `dateTo` when it has no lock date or one before it. Returns the
 * date to write, or null when nothing must be written.
 */
export function fecLockDateUpdate(input: {
  readonly testFile: boolean;
  readonly currentLockDate: string | null | undefined;
  readonly dateTo: string;
}): string | null {
  if (input.testFile) return null;
  if (!input.currentLockDate || input.currentLockDate < input.dateTo) return input.dateTo;
  return null;
}

/**
 * The date defaults from the report context (:18-19):
 * `context.report_dates.date_from/date_to`, or null.
 */
export function fecReportDates(context: {
  readonly report_dates?: { readonly date_from?: string; readonly date_to?: string } | null;
}): { dateFrom: string | null; dateTo: string | null } {
  return {
    dateFrom: context.report_dates?.date_from ?? null,
    dateTo: context.report_dates?.date_to ?? null,
  };
}

/** `_onchange_export_file` (:29-32): leaving test mode forces the official export. */
export function fecExportTypeOnchange(input: {
  readonly testFile: boolean;
  readonly exportType: FecExportType;
}): FecExportType {
  return input.testFile ? input.exportType : 'official';
}

/** The `generate_fec` result shape for the flat file (:401-405). */
export interface FecFileResult {
  readonly file_name: string;
  readonly file_type: 'txt';
}
