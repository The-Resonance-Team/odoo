import { expr, line, text } from './report-row';
import type { SnRawReportLine } from './report-types';

/**
 * The deductible half of the Senegal VAT report line tree, in document order:
 * the deductible total, its prepayment and purchase children, the credit and
 * the balance/credit-to-report lines (l10n_sn/data/account_tax_report_data.xml:155-333).
 */
export const SN_DEDUCTIBLE_REPORT_LINES: readonly SnRawReportLine[] = [
  // account_tax_report_line_sn_deductible, XML :155-285
  line(
    'account_tax_report_line_sn_deductible',
    'SN_VAT_DEDUCT',
    text('Deductible', 'Déductible'),
    null,
    [
      expr(
        'account_tax_report_line_sn_deductible_base',
        'base',
        'aggregation',
        'SN_PREPAY.base + SN_IMPORT.base + SN_DOMESTIC.base',
      ),
      expr(
        'account_tax_report_line_sn_deductible_tax',
        'tax',
        'aggregation',
        'SN_PREPAY.tax + SN_IMPORT.tax + SN_DOMESTIC.tax + SN_REIMBURSEMENT_ACCEPTED.tax + SN_CREDIT.tax',
      ),
    ],
  ),
  // account_tax_report_line_sn_prepayment, XML :172-217
  line(
    'account_tax_report_line_sn_prepayment',
    'SN_PREPAY',
    text('Tax Prepayment', 'Précompte de TVA'),
    'account_tax_report_line_sn_deductible',
    [
      expr(
        'account_tax_report_line_sn_prepayment_base',
        'base',
        'aggregation',
        'SN_WITHHOLDING.base',
      ),
      expr(
        'account_tax_report_line_sn_prepayment_tax',
        'tax',
        'aggregation',
        'SN_WITHHOLDING.tax + SN_DDI.tax',
      ),
    ],
  ),
  // account_tax_report_line_sn_withholding, XML :189-204
  line(
    'account_tax_report_line_sn_withholding',
    'SN_WITHHOLDING',
    text('Withholding', 'Retenues à la source'),
    'account_tax_report_line_sn_prepayment',
    [
      expr('account_tax_report_line_sn_withholding_base', 'base', 'tax_tags', 'base_withholding'),
      expr('account_tax_report_line_sn_withholding_tax', 'tax', 'tax_tags', 'tax_withholding'),
    ],
  ),
  // account_tax_report_line_sn_ddi, XML :206-217
  line(
    'account_tax_report_line_sn_ddi',
    'SN_DDI',
    text('DDI checks', 'Imputation de chèques DDI'),
    'account_tax_report_line_sn_prepayment',
    [expr('account_tax_report_line_sn_ddi_tax', 'tax', 'tax_tags', 'ddi')],
  ),
  // account_tax_report_line_sn_deductible_import, XML :220-235
  line(
    'account_tax_report_line_sn_deductible_import',
    'SN_IMPORT',
    text('Importations', 'Importations'),
    'account_tax_report_line_sn_deductible',
    [
      expr('account_tax_report_line_sn_deductible_import_base', 'base', 'tax_tags', 'base_import'),
      expr('account_tax_report_line_sn_deductible_import_tax', 'tax', 'tax_tags', 'tax_import'),
    ],
  ),
  // account_tax_report_line_sn_deductible_taxable, XML :237-252
  line(
    'account_tax_report_line_sn_deductible_taxable',
    'SN_DOMESTIC',
    text('Domestic purchases', 'Achats intérieurs'),
    'account_tax_report_line_sn_deductible',
    [
      expr(
        'account_tax_report_line_sn_deductible_taxable_base',
        'base',
        'tax_tags',
        'base_purchase',
      ),
      expr('account_tax_report_line_sn_deductible_taxable_tax', 'tax', 'tax_tags', 'tax_purchase'),
    ],
  ),
  // account_tax_report_line_sn_reimbursement_accepted, XML :254-265
  line(
    'account_tax_report_line_sn_reimbursement_accepted',
    'SN_REIMBURSEMENT_ACCEPTED',
    text('Reimbursements accepted', 'Remboursements demandés et accordés'),
    'account_tax_report_line_sn_deductible',
    [
      expr('account_tax_report_line_reimbursement_accepted_tax', 'tax', 'external', 'sum', {
        subformula: 'editable',
      }),
    ],
  ),
  // account_tax_report_line_sn_tva_credit, XML :267-285
  line(
    'account_tax_report_line_sn_tva_credit',
    'SN_CREDIT',
    text("Last month's credit", 'Crédit de TVA du mois précédent'),
    'account_tax_report_line_sn_deductible',
    [
      expr(
        'account_tax_report_line_sn_tva_credit_tax',
        'tax',
        'aggregation',
        'SN_CREDIT._applied_carryover_tax',
      ),
      expr(
        'account_tax_report_line_sn_tva_credit_tax_carryover',
        '_applied_carryover_tax',
        'external',
        'most_recent',
        { dateScope: 'previous_return_period' },
      ),
    ],
  ),
  // account_tax_report_line_sn_due, XML :288-299
  line(
    'account_tax_report_line_sn_due',
    'SN_DUE',
    text('Balance due', 'Solde Total Exigible'),
    null,
    [
      expr(
        'account_tax_report_line_sn_due_tax',
        'tax',
        'aggregation',
        'SN_OPE.tax - SN_VAT_DEDUCT.tax',
        {
          subformula: 'if_above(XOF(0))',
        },
      ),
    ],
  ),
  // account_tax_report_line_sn_to_report, XML :301-319
  line(
    'account_tax_report_line_sn_to_report',
    'SN_REPORT',
    text('Credit to report', 'Crédit de TVA à reporter'),
    null,
    [
      // carryover_target is explicitly cleared by the XML (eval False).
      expr(
        'account_tax_report_line_sn_to_report_tax',
        'tax',
        'aggregation',
        'SN_VAT_DEDUCT.tax - SN_OPE.tax',
        {
          subformula: 'if_above(XOF(0))',
        },
      ),
      expr(
        'account_tax_report_line_sn_to_report_carryover',
        '_carryover_tax',
        'aggregation',
        'SN_REPORT.tax',
        { carryoverTarget: 'SN_CREDIT._applied_carryover_tax' },
      ),
    ],
  ),
  // account_tax_report_line_sn_reimbursement_review, XML :321-333
  line(
    'account_tax_report_line_sn_reimbursement_review',
    'SN_REIMBURSEMENT_REVIEW',
    text('Reimbursement under review', 'Remboursements demandés et en instruction'),
    null,
    [
      expr('account_tax_report_line_sn_reimbursement_review_tax', 'tax', 'external', 'sum', {
        subformula: 'editable',
      }),
    ],
  ),
];
