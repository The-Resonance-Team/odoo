/** Sale and purchase journal values of the LATAM chart template fragment. */
export interface LatamJournalTemplateValues {
  readonly sale: { readonly l10n_latam_use_documents: true };
  readonly purchase: { readonly l10n_latam_use_documents: true };
}

/**
 * `account.chart.template._get_latam_document_account_journal`
 * (account_chart_template.py:9-16): when the company localization uses
 * documents, the sale and purchase journals load with "Use Documents?" set.
 * Null is Odoo's implicit None, which contributes no values.
 */
export function latamJournalTemplateValues(
  companyUseDocuments: boolean,
): LatamJournalTemplateValues | null {
  if (!companyUseDocuments) {
    return null;
  }
  return {
    sale: { l10n_latam_use_documents: true },
    purchase: { l10n_latam_use_documents: true },
  };
}
