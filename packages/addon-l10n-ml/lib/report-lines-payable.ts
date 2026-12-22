import type { MlReportLineSpec } from './report-types';

/**
 * The payable and deductible side of the Mali VAT report: the nine root lines
 * after `ML_SALES` and their nested `children_ids` from
 * `l10n_ml/data/account_tax_report_data.xml`. See `report-data.ts` for the
 * shared conventions.
 */
export const ML_VAT_REPORT_PAYABLE_LINES: readonly MlReportLineSpec[] = [
  {
    xmlid: 'account_tax_report_line_ml_refund_regularisation',
    code: 'ML_REFUND_REGU',
    name: {
      en_US: 'VAT refund following adjustment',
      fr_FR: 'Reversement de T.V.A Suite à Régularisation',
    },
    expressions: [
      [
        'account_tax_report_line_ml_refund_regularisation_tax',
        'tax',
        'external',
        'sum',
        { subformula: 'editable' },
      ],
    ],
  },
  {
    xmlid: 'account_tax_report_line_ml_gross_pay',
    code: 'ML_GROSS_PAY',
    name: { en_US: 'Gross VAT to pay', fr_FR: 'TVA Brute à payer' },
    expressions: [
      [
        'account_tax_report_line_ml_gross_pay_tax',
        'tax',
        'aggregation',
        'ML_REFUND_REGU.tax + ML_SALES.tax',
      ],
    ],
  },
  {
    xmlid: 'account_tax_report_line_ml_deductible',
    code: 'ML_DEDUCTIBLE',
    name: { en_US: 'Deductible', fr_FR: 'Déductible' },
    expressions: [
      ['account_tax_report_line_ml_deductible_base', 'base', 'aggregation', 'ML_PURC_TAXABLE.base'],
      [
        'account_tax_report_line_ml_deductible_tax',
        'tax',
        'aggregation',
        'ML_PURC_TAXABLE.tax + ML_WITHHELD.tax + ML_DEDU_ADJUSTMENT.tax',
      ],
    ],
    children: [
      {
        xmlid: 'account_tax_report_line_ml_purchases_taxable',
        code: 'ML_PURC_TAXABLE',
        name: { en_US: 'Taxable', fr_FR: 'Taxable' },
        expressions: [
          ['account_tax_report_line_ml_purchases_taxable_base', 'base', 'tax_tags', 'purc_base'],
          ['account_tax_report_line_ml_purchases_taxable_tax', 'tax', 'tax_tags', 'purc_tax'],
        ],
      },
      {
        xmlid: 'account_tax_report_line_ml_purchases_withheld',
        code: 'ML_WITHHELD',
        name: {
          en_US: 'VAT withheld by clients',
          fr_FR: 'T.V.A Retenue à la Source par les Clients',
        },
        expressions: [
          [
            'account_tax_report_line_ml_purchases_withheld_tax',
            'tax',
            'external',
            'sum',
            { subformula: 'editable' },
          ],
        ],
      },
      {
        xmlid: 'account_tax_report_line_ml_purchases_deduction_adjustment',
        code: 'ML_DEDU_ADJUSTMENT',
        name: {
          en_US: 'Additional deduction following adjustment',
          fr_FR: 'Complément de Déduction Suite à Régularisation',
        },
        expressions: [
          [
            'account_tax_report_line_ml_purchases_deduction_adjustment_tax',
            'tax',
            'external',
            'sum',
            { subformula: 'editable' },
          ],
        ],
      },
    ],
  },
  {
    xmlid: 'account_tax_report_line_ml_purchases_credit_reported',
    code: 'ML_CREDIT_REPORTED',
    name: {
      en_US: 'Credit to be carried forward from previous months',
      fr_FR: 'Crédit des Mois Précédents à reporter',
    },
    expressions: [
      [
        'account_tax_report_line_ml_purchases_credit_reported_tax',
        'tax',
        'aggregation',
        'ML_CREDIT_REPORTED._applied_carryover_tax',
      ],
      [
        'account_tax_report_line_ml_purchases_credit_reported_tax_carryover',
        '_applied_carryover_tax',
        'external',
        'most_recent',
        { dateScope: 'previous_return_period' },
      ],
    ],
  },
  {
    xmlid: 'account_tax_report_line_ml_deductions',
    code: 'ML_DEDUCTIONS',
    name: { en_US: 'Total deductions', fr_FR: 'Total des Déductions' },
    expressions: [
      [
        'account_tax_report_line_ml_deductions_tax',
        'tax',
        'aggregation',
        'ML_DEDUCTIBLE.tax + ML_CREDIT_REPORTED.tax',
      ],
    ],
  },
  {
    xmlid: 'account_tax_report_line_ml_to_pay',
    code: 'ML_TO_PAY',
    name: { en_US: 'Net VAT to pay', fr_FR: 'TVA Nette à payer' },
    expressions: [
      [
        'account_tax_report_line_ml_to_pay_tax',
        'tax',
        'aggregation',
        'ML_SALES.tax - ML_DEDUCTIONS.tax',
        { subformula: 'if_above(XOF(0))' },
      ],
    ],
  },
  {
    xmlid: 'account_tax_report_line_ml_credit_report',
    code: 'ML_CREDIT_REPORT',
    name: { en_US: 'VAT credit to report', fr_FR: 'Crédit de T.V.A à reporter' },
    expressions: [
      [
        'account_tax_report_line_ml_credit_report_tax',
        'tax',
        'aggregation',
        'ML_DEDUCTIONS.tax - ML_SALES.tax',
        { subformula: 'if_above(XOF(0))' },
      ],
    ],
  },
  {
    xmlid: 'account_tax_report_line_ml_reimbursement',
    code: 'ML_REIMBURSEMENT',
    name: { en_US: 'Reimbursement Asked', fr_FR: 'Remboursement Demandé' },
    expressions: [
      [
        'account_tax_report_line_ml_reimbursement_tax',
        'tax',
        'external',
        'sum',
        { subformula: 'editable' },
      ],
    ],
  },
  {
    xmlid: 'account_tax_report_line_ml_credit_report_deductions',
    code: 'ML_CREDIT_REPROT_DEDU',
    name: {
      en_US: 'Credit to report coming from deductions',
      fr_FR: 'Crédit à Reporter Provenant des Déductions',
    },
    expressions: [
      [
        'account_tax_report_line_ml_credit_report_deductions_tax',
        'tax',
        'aggregation',
        'ML_CREDIT_REPORT.tax - ML_REIMBURSEMENT.tax',
        { subformula: 'if_above(XOF(0))', carryoverTarget: null },
      ],
      [
        'account_tax_report_line_ml_credit_report_deductions_carryover',
        '_carryover_tax',
        'aggregation',
        'ML_CREDIT_REPROT_DEDU.tax',
        { carryoverTarget: 'ML_CREDIT_REPORTED._applied_carryover_tax' },
      ],
    ],
  },
];
