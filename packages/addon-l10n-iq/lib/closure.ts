import { IQ_ACCOUNTS, IQ_TAXES, type IqAccountBundleRow, type IqTaxBundleRow } from './bundle';
import { IqLocalizationError } from './errors';

/**
 * Parents-first closure of the accounts named by xmlid: every requested
 * account plus its parent_id ancestors, each once, parent before child.
 *
 * Odoo creates template records parent first (the nested many2one of
 * _load_records, chart_template.py:628-640), so this is the order a loader
 * must follow. An unknown requested xmlid is a dangling template reference
 * and raises; an unknown ancestor cannot happen because the bundle asserts
 * every parent_id resolves.
 */
export function iqAccountClosure(
  xmlids: Iterable<string>,
  accounts: readonly IqAccountBundleRow[] = IQ_ACCOUNTS,
): readonly IqAccountBundleRow[] {
  const byXmlid = new Map(accounts.map((row) => [row.xmlid, row]));
  const ordered: IqAccountBundleRow[] = [];
  const seen = new Set<string>();
  const visit = (xmlid: string): void => {
    if (seen.has(xmlid)) return;
    const row = byXmlid.get(xmlid);
    if (!row) {
      throw new IqLocalizationError('unknown_account', 'unknown_account: ' + xmlid);
    }
    seen.add(xmlid);
    if (row.parentXmlid) visit(row.parentXmlid);
    ordered.push(row);
  };
  for (const xmlid of xmlids) visit(xmlid);
  return ordered;
}

/**
 * The accounts the IQ taxes reference from repartition lines
 * (l10n_iq/data/template/account.tax-iq.csv repartition_line_ids/account_id):
 * the VAT output account for the three sale taxes and the withholding payable
 * account for the two purchase taxes, each with its iq_group_* parent, in the
 * parents-first order Odoo loads them (chart_template.py:628-640).
 */
export function iqTaxAccountClosure(
  accounts: readonly IqAccountBundleRow[] = IQ_ACCOUNTS,
  taxes: readonly IqTaxBundleRow[] = IQ_TAXES,
): readonly IqAccountBundleRow[] {
  const xmlids = new Set<string>();
  for (const tax of taxes) {
    for (const line of tax.repartitionLines) {
      if (line.accountXmlid !== null) xmlids.add(line.accountXmlid);
    }
  }
  return iqAccountClosure(xmlids, accounts);
}
