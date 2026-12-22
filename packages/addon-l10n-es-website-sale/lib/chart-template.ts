// Simplified-invoice journal values for the Spanish chart template.
//
// Source: odoo-old/addons/l10n_es_website_sale/models/account_chart_template.py:9-32
// (Odoo 20 @ 67611077d3ee).
import {
  SIMPLIFIED_JOURNAL_CODE,
  SIMPLIFIED_JOURNAL_NAME,
  SIMPLIFIED_JOURNAL_TYPE,
  SIMPLIFIED_JOURNAL_XMLID,
} from './simplified-journal';

export interface SimplifiedJournalSource {
  /**
   * `self.ref('sale', raise_if_not_found=False)` (account_chart_template.py:18):
   * the Sales journal, or null when it does not exist. Only its default
   * account is read.
   */
  readonly saleJournal: { readonly defaultAccountId: number | null } | null;
  /** `self.env.company.income_account_id.id` (account_chart_template.py:22). */
  readonly companyIncomeAccountId: number | null;
}

export interface SimplifiedJournalValues {
  /** English source of `self.env._("Simplified Invoice")`; translations are not ported. */
  readonly name: string;
  readonly type: 'sale';
  readonly code: 'SINV';
  readonly show_on_dashboard: false;
  readonly default_account_id?: number;
}

/** The `@template(model='account.journal')` return value, keyed by xmlid. */
export type SimplifiedJournalTemplateValues = {
  readonly [SIMPLIFIED_JOURNAL_XMLID]: SimplifiedJournalValues;
};

/**
 * `_get_simplified_journal` (account_chart_template.py:9-32): a sale journal
 * named "Simplified Invoice" with code SINV, hidden from the dashboard, whose
 * default account follows the Sales journal when that journal exists and the
 * company income account otherwise. A Sales journal with no default account
 * yields no `default_account_id`; it does not fall back to the income account.
 */
export function esSimplifiedJournalTemplateValues(
  source: SimplifiedJournalSource,
): SimplifiedJournalTemplateValues {
  const defaultAccountId = source.saleJournal
    ? source.saleJournal.defaultAccountId
    : source.companyIncomeAccountId;

  const values: SimplifiedJournalValues = {
    name: SIMPLIFIED_JOURNAL_NAME,
    type: SIMPLIFIED_JOURNAL_TYPE,
    code: SIMPLIFIED_JOURNAL_CODE,
    show_on_dashboard: false,
    ...(defaultAccountId ? { default_account_id: defaultAccountId } : {}),
  };
  return { [SIMPLIFIED_JOURNAL_XMLID]: values };
}
