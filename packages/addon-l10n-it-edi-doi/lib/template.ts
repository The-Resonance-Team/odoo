// Italian chart-template values of the addon.
//
// Sources: models/account_chart_template.py:9-26 and
// data/template/account.tax-it.csv, account.fiscal.position-it.csv. The CSV
// loading (`_parse_csv`, `_deref_account_tags`) is out of scope; the values
// below are the payload those files install.

/** The Declaration of Intent tax xmlid (account_chart_template.py:23). */
export const DOI_TAX_XMLID = '00di';

/** The Declaration of Intent fiscal position xmlid (account_chart_template.py:24). */
export const DOI_FISCAL_POSITION_XMLID = 'declaration_of_intent_fiscal_position';

/**
 * Company defaults set on the Italian chart (account_chart_template.py:19-26).
 * Odoo keys them by company id; the company is the caller's.
 */
export function chartTemplateCompanyDefaults(): {
  l10n_it_edi_doi_tax_id: string;
  l10n_it_edi_doi_fiscal_position_id: string;
} {
  return {
    l10n_it_edi_doi_tax_id: DOI_TAX_XMLID,
    l10n_it_edi_doi_fiscal_position_id: DOI_FISCAL_POSITION_XMLID,
  };
}

/** The tax payload of data/template/account.tax-it.csv (0% exempt sale tax). */
export const DOI_TAX_TEMPLATE_VALUES = {
  id: DOI_TAX_XMLID,
  name: '0% E',
  description: 'Declaration of Intent',
  invoiceLabel: '0%',
  sequence: 950,
  amount: 0,
  amountType: 'percent',
  typeTaxUse: 'sale',
  taxGroupId: 'tax_group_fuori',
  exemptReason: 'N3.5',
  invoiceLegalNotes: 'art. 8, c. 1, lett. c) D.P.R. 633/1972',
  fiscalPositionIds: [DOI_FISCAL_POSITION_XMLID],
  originalTaxIds: ['10v', '5v', '4v', '22v'],
} as const;

/** The fiscal position payload of data/template/account.fiscal.position-it.csv. */
export const DOI_FISCAL_POSITION_TEMPLATE_VALUES = {
  id: DOI_FISCAL_POSITION_XMLID,
  name: 'Declaration of Intent',
  nameIt: 'Dichiarazione di Intento',
  sequence: 10,
  autoApply: false,
  vatRequired: false,
  note: 'Not taxable (art. 8, c. 1, lett. c) D.P.R. 633/1972) letter intent',
  noteIt: 'Non imponibile (art. 8, c. 1, lett. c) D.P.R. 633/1972) Lettera intento',
} as const;
