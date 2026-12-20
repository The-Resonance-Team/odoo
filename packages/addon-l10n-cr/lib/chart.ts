import {
  CR_ACCOUNTS,
  CR_TAX_GROUPS,
  CR_TAXES,
  type CrAccountBundleRow,
  type CrTaxBundleRow,
  type CrTaxGroupBundleRow,
} from './bundle';
import { CrDataError } from './errors';

const ACCOUNT_XMLID_PREFIX = 'account_account_template_';

/**
 * Odoo chart-template account xmlid for a CR code: the shipped id column is
 * `account_account_template_` plus the code with dots as underscores
 * (account.account-cr.csv:2-99, e.g. '0.112001' ->
 * 'account_account_template_0_112001').
 */
export function crAccountXmlidForCode(code: string): string {
  if (!/^\d+(\.\d+)+$/.test(code)) {
    throw new CrDataError('invalid_account_code', `invalid_account_code: ${code}`);
  }
  return ACCOUNT_XMLID_PREFIX + code.replaceAll('.', '_');
}

/**
 * Inverse of crAccountXmlidForCode for the CR `0.NNNNNN` shape; null for an
 * xmlid outside the account template namespace (no CR row to name).
 */
export function crAccountCodeFromXmlid(xmlid: string): string | null {
  if (!xmlid.startsWith(ACCOUNT_XMLID_PREFIX)) return null;
  const match = /^(\d+)_(\d+)$/.exec(xmlid.slice(ACCOUNT_XMLID_PREFIX.length));
  return match ? `${match[1]}.${match[2]}` : null;
}

/** The account row with this chart code; codes are unique in the bundle. */
export function crAccountByCode(code: string): CrAccountBundleRow | undefined {
  return CR_ACCOUNTS.find((row) => row.code === code);
}

/** The account row with this template xmlid. */
export function crAccountByXmlid(xmlid: string): CrAccountBundleRow | undefined {
  return CR_ACCOUNTS.find((row) => row.xmlid === xmlid);
}

/** The tax row with this template xmlid. */
export function crTaxByXmlid(xmlid: string): CrTaxBundleRow | undefined {
  return CR_TAXES.find((row) => row.xmlid === xmlid);
}

/** The tax group row with this template xmlid. */
export function crTaxGroupByXmlid(xmlid: string): CrTaxGroupBundleRow | undefined {
  return CR_TAX_GROUPS.find((row) => row.xmlid === xmlid);
}

/** Every account row of one Odoo account_type, in CSV order. */
export function crAccountsByType(accountType: string): readonly CrAccountBundleRow[] {
  return CR_ACCOUNTS.filter((row) => row.accountType === accountType);
}

/** Every tax row of one type_tax_use ('sale', 'purchase', ...), in CSV order. */
export function crTaxesByTypeUse(typeTaxUse: string): readonly CrTaxBundleRow[] {
  return CR_TAXES.filter((row) => row.typeTaxUse === typeTaxUse);
}

const byCode = (a: CrAccountBundleRow, b: CrAccountBundleRow): number =>
  a.code < b.code ? -1 : a.code > b.code ? 1 : 0;

/**
 * Accounts the tax templates post to, deduplicated and sorted by code: the
 * repartition account_id column of account.tax-cr.csv:2-9 (the 13% IVA tax
 * lines both post to 0.212101, account.account-cr.csv:42).
 */
export function crTaxRepartitionAccountXmlids(): readonly string[] {
  const xmlids = new Set<string>();
  for (const tax of CR_TAXES) {
    for (const line of tax.repartitionLines) {
      if (line.accountXmlid !== null) xmlids.add(line.accountXmlid);
    }
  }
  return [...xmlids]
    .map((xmlid) => crAccountByXmlid(xmlid))
    .filter((row): row is CrAccountBundleRow => row !== undefined)
    .sort(byCode)
    .map((row) => row.xmlid);
}

/**
 * The account closure the CR tax templates need, sorted by code: the
 * repartition accounts above plus the accounts that carry a tax_ids link
 * (account.account-cr.csv:58 is the only one, 0.410001 -> IV_0). Odoo only
 * creates this closure when loading taxes, not the whole chart.
 */
export function crAccountTaxClosure(): readonly CrAccountBundleRow[] {
  const xmlids = new Set<string>(crTaxRepartitionAccountXmlids());
  for (const account of CR_ACCOUNTS) {
    if (account.taxXmlids.length > 0) xmlids.add(account.xmlid);
  }
  return [...xmlids]
    .map((xmlid) => crAccountByXmlid(xmlid))
    .filter((row): row is CrAccountBundleRow => row !== undefined)
    .sort(byCode);
}
