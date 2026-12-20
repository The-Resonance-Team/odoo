/**
 * Pure queries over the Finnish chart bundle and VAT report structure
 * (odoo-old @67611077d3ee). They answer the questions a loader or a report
 * engine would ask before writing rows; no database access is involved.
 */
import {
  FI_ACCOUNTS,
  FI_TAXES,
  FI_TAX_TAG_NAMES,
  type FiAccountBundleRow,
  type FiTaxBundleRow,
} from './bundle';
import { FI_TAX_REPORT, type FiReportLine, type FiTaxReport } from './report';

/** Account by its l10n_fi xmlid (e.g. account_1501), or null. */
export function fiAccountByXmlid(
  xmlid: string,
  accounts: readonly FiAccountBundleRow[] = FI_ACCOUNTS,
): FiAccountBundleRow | null {
  return accounts.find((account) => account.xmlid === xmlid) ?? null;
}

/** Account by its 4-digit code (e.g. 1501), or null. */
export function fiAccountByCode(
  code: string,
  accounts: readonly FiAccountBundleRow[] = FI_ACCOUNTS,
): FiAccountBundleRow | null {
  return accounts.find((account) => account.code === code) ?? null;
}

/** Tax by its l10n_fi xmlid, or null. */
export function fiTaxByXmlid(
  xmlid: string,
  taxes: readonly FiTaxBundleRow[] = FI_TAXES,
): FiTaxBundleRow | null {
  return taxes.find((tax) => tax.xmlid === xmlid) ?? null;
}

/**
 * Taxes whose repartition lines carry the tag name. A VAT report tax_tags
 * expression reads its balance from exactly these taxes.
 */
export function fiTaxesByTag(
  tagName: string,
  taxes: readonly FiTaxBundleRow[] = FI_TAXES,
): FiTaxBundleRow[] {
  return taxes.filter((tax) =>
    tax.repartitionLines.some((line) => line.tagNames.includes(tagName)),
  );
}

/**
 * The account closure of the tax data: every account xmlid referenced by a
 * repartition line, sorted. A loader creating only the taxes needs these
 * accounts (plus whatever the chart defaults reference).
 */
export function fiTaxAccountClosure(
  taxes: readonly FiTaxBundleRow[] = FI_TAXES,
): readonly string[] {
  const closure = new Set<string>();
  for (const tax of taxes) {
    for (const line of tax.repartitionLines) {
      if (line.accountXmlid) closure.add(line.accountXmlid);
    }
  }
  return [...closure].sort();
}

/** Taxes linked to a fiscal position through the tax CSV fiscal_position_ids. */
export function fiFiscalPositionTaxes(
  fiscalPositionXmlid: string,
  taxes: readonly FiTaxBundleRow[] = FI_TAXES,
): FiTaxBundleRow[] {
  return taxes.filter((tax) => tax.fiscalPositionXmlids.includes(fiscalPositionXmlid));
}

/** All tax tag names referenced by the report's expressions, in first-seen order. */
export function fiReportTagNames(report: FiTaxReport = FI_TAX_REPORT): readonly string[] {
  const names = new Set<string>();
  for (const line of report.lines) {
    for (const expression of line.expressions) {
      for (const tag of expression.references.tags) names.add(tag);
    }
  }
  return [...names];
}

/**
 * Report tag names the tax bundle does not define (the report-only tags).
 * l10n_fi's report references fi_vat_relief, which no tax repartition line
 * carries.
 */
export function fiReportMissingTags(
  report: FiTaxReport = FI_TAX_REPORT,
  taxTagNames: readonly string[] = FI_TAX_TAG_NAMES,
): readonly string[] {
  const known = new Set(taxTagNames);
  return fiReportTagNames(report).filter((tag) => !known.has(tag));
}

/** Report line by its code, or null. */
export function fiReportLineByCode(
  code: string,
  report: FiTaxReport = FI_TAX_REPORT,
): FiReportLine | null {
  return report.lines.find((line) => line.code === code) ?? null;
}
