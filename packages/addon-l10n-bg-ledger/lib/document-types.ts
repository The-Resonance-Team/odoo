// Port of the Bulgarian VAT document selections of l10n_bg_ledger.
//
// Source: odoo-old/addons/l10n_bg_ledger/models/account_journal.py and
// models/account_move.py (Odoo 20 @ 67611077d3ee). These are ORM Selection
// values: the fields, views and translations stay out of scope
// (docs/diff/l10n-bg-ledger.md).

/** One Odoo Selection row: the stored code and its English source label. */
export interface BgSelectionRow {
  readonly code: string;
  readonly label: string;
}

/**
 * `_l10n_bg_document_type_selection_values`
 * (account_journal.py:11-26, repeated verbatim at account_move.py:22-37).
 *
 * The label is Odoo's English source string; the bg.po translations are not
 * ported. The order is the selection order Odoo returns.
 */
export const BG_DOCUMENT_TYPES: readonly BgSelectionRow[] = [
  { code: '01', label: '01 - Invoice' },
  { code: '02', label: '02 - Debit notice' },
  { code: '03', label: '03 - Credit notice' },
  { code: '07', label: '07 - Customs declaration' },
  { code: '09', label: '09 - Protocol or another document' },
  { code: '11', label: '11 - Invoice - cash account' },
  { code: '12', label: '12 - Debit notification - cash account' },
  { code: '13', label: '13 - Credit notification - cash account' },
  { code: '81', label: '81 - Report for the sales carried out' },
  { code: '82', label: '82 - Report for the sales carried out by a special levying procedure' },
  { code: '91', label: '91 - Protocol of due tax under Art. 151c, Para 3 of the Act' },
  {
    code: '93',
    label:
      '93 - Protocol of due tax under Art. 151c, Para 7 of the Act with a recipient being a person not applying the special regime',
  },
  {
    code: '94',
    label:
      '94 - Protocol of due tax under Art. 151c, Para 7 of the Act with a recipient being a person applying the special regime',
  },
];

/**
 * `l10n_bg_exemption_reason` selection (account_move.py:16-20). English source
 * labels only; the selection has no default and no compute in Odoo.
 */
export const BG_EXEMPTION_REASONS: readonly BgSelectionRow[] = [
  { code: '01', label: '01 - A delivery under Part 1 of Appendix 2 of LVAT' },
  { code: '02', label: '02 - A delivery under Part 2 of Appendix 2 of LVAT' },
  { code: '03', label: '03 - Import under Appendix 3 of VAT act' },
];
