import { computeFoldability, computeHierarchyLevel } from './report-lines';
import type { KmReportExpression, KmReportLine, KmTaxReport } from './report-types';
import type { KmTranslatedText } from './types';

/**
 * The Comoros VAT report of l10n_km as pure data.
 *
 * Provenance: odoo-old/addons/l10n_km/data/account_tax_report_data.xml:3-215
 * (one account.report, two columns, twelve lines and twenty expressions).
 * The root element is a plain `<odoo>`, so unlike a file with
 * `auto_sequence="1"` no sequence is assigned: every sequence below is null
 * (the ORM default), and `_order = 'sequence, id'` falls back to id order,
 * which is document order (odoo/tools/convert.py:620-628, :660-665).
 */

const expr = (
  xmlid: string,
  label: string,
  engine: KmReportExpression['engine'],
  formula: string,
  extra: Partial<Pick<KmReportExpression, 'subformula' | 'dateScope' | 'carryoverTarget'>> = {},
): KmReportExpression => ({
  xmlid,
  label,
  engine,
  formula,
  subformula: extra.subformula ?? null,
  dateScope: extra.dateScope ?? 'strict_range',
  carryoverTarget: extra.carryoverTarget ?? null,
});

const OPERATIONS = 'account_tax_report_line_km_operations';

interface KmLineInput {
  readonly xmlid: string;
  readonly code: string;
  readonly name: KmTranslatedText;
  readonly expressions: readonly KmReportExpression[];
  readonly parent?: { readonly xmlid: string; readonly hierarchyLevel: number };
  readonly hasChildren?: boolean;
}

const line = (input: KmLineInput): KmReportLine => ({
  xmlid: input.xmlid,
  code: input.code,
  name: input.name,
  hierarchyLevel: computeHierarchyLevel(input.parent?.hierarchyLevel ?? null),
  parentXmlid: input.parent?.xmlid ?? null,
  sequence: null,
  foldability: computeFoldability(input.expressions, input.hasChildren ?? false),
  expressions: input.expressions,
});

/** A taxable-rate child line: its base and tax tax_tags expressions. */
const rateLine = (
  xmlid: string,
  code: string,
  name: KmTranslatedText,
  rate: string,
): KmReportLine =>
  line({
    xmlid,
    code,
    name,
    parent: { xmlid: OPERATIONS, hierarchyLevel: 1 },
    expressions: [
      expr(`${xmlid}_base`, 'base', 'tax_tags', `-base_${rate}`),
      expr(`${xmlid}_tax`, 'tax', 'tax_tags', `-tax_${rate}`),
    ],
  });

export const KM_TAX_REPORT: KmTaxReport = {
  xmlid: 'account_tax_report_km',
  name: { en_US: 'VAT Report', fr: 'Déclaration TVA' },
  rootReportRef: 'account.generic_tax_report',
  countryRef: 'base.km',
  allowForeignVat: true,
  availabilityCondition: 'country',
  sequence: null,
  columns: [
    {
      xmlid: 'account_tax_report_km_balance',
      name: { en_US: 'Base', fr: 'Base' },
      expressionLabel: 'base',
      figureType: 'monetary',
      sequence: null,
    },
    {
      xmlid: 'account_tax_report_km_tax',
      name: { en_US: 'Tax', fr: 'Taxe' },
      expressionLabel: 'tax',
      figureType: 'monetary',
      sequence: null,
    },
  ],
  lines: [
    line({
      xmlid: OPERATIONS,
      code: 'KM_OPERATIONS',
      name: { en_US: 'Operations', fr: 'Opérations' },
      hasChildren: true,
      expressions: [
        expr(
          'account_tax_report_line_km_sales_base',
          'base',
          'aggregation',
          'KM_25.base + KM_10.base + KM_7_5.base + KM_5.base + KM_3.base + KM_EXEMPT.base + KM_EXPORT.base',
        ),
        expr(
          'account_tax_report_line_km_sales_tax',
          'tax',
          'aggregation',
          'KM_25.tax + KM_10.tax + KM_7_5.tax + KM_5.tax + KM_3.tax',
        ),
      ],
    }),
    rateLine(
      'account_tax_report_line_km_operations_25',
      'KM_25',
      { en_US: 'Taxable at 25%', fr: 'Taxable à 25%' },
      '25',
    ),
    rateLine(
      'account_tax_report_line_km_operations_10',
      'KM_10',
      { en_US: 'Taxable at 10%', fr: 'Taxable à 10%' },
      '10',
    ),
    rateLine(
      'account_tax_report_line_km_operations_7_5',
      'KM_7_5',
      { en_US: 'Taxable at 7.5%', fr: 'Taxable à 7.5%' },
      '7_5',
    ),
    rateLine(
      'account_tax_report_line_km_operations_5',
      'KM_5',
      { en_US: 'Taxable at 5%', fr: 'Taxable à 5%' },
      '5',
    ),
    rateLine(
      'account_tax_report_line_km_operations_3',
      'KM_3',
      { en_US: 'Taxable at 3%', fr: 'Taxable à 3%' },
      '3',
    ),
    line({
      xmlid: 'account_tax_report_line_km_operations_exempt',
      code: 'KM_EXEMPT',
      name: { en_US: 'Exempt', fr: 'Exonéré' },
      parent: { xmlid: OPERATIONS, hierarchyLevel: 1 },
      expressions: [
        expr('account_tax_report_line_km_operations_exempt_base', 'base', 'tax_tags', '-km_exempt'),
      ],
    }),
    line({
      xmlid: 'account_tax_report_line_km_operations_export',
      code: 'KM_EXPORT',
      name: { en_US: 'Export', fr: 'Exportations' },
      parent: { xmlid: OPERATIONS, hierarchyLevel: 1 },
      expressions: [
        expr('account_tax_report_line_km_operations_export_base', 'base', 'tax_tags', '-km_export'),
      ],
    }),
    line({
      xmlid: 'account_tax_report_line_km_prepayment',
      code: 'KM_PREPAYMENTS',
      name: { en_US: 'Prepayments made', fr: 'Avances réalisées' },
      expressions: [
        expr('account_tax_report_line_km_prepayment_tax', 'tax', 'tax_tags', 'km_prepayments'),
      ],
    }),
    line({
      xmlid: 'account_tax_report_line_km_credit_reported',
      code: 'KM_CREDIT_REPORTED',
      name: {
        en_US: 'Credit balance from previous return',
        fr: 'Crédit reporté de la déclaration précédente',
      },
      expressions: [
        expr(
          'account_tax_report_line_km_credit_reported_tax',
          'tax',
          'aggregation',
          'KM_CREDIT_REPORTED._applied_carryover_tax',
        ),
        expr(
          'account_tax_report_line_km_credit_reported_tax_carryover',
          '_applied_carryover_tax',
          'external',
          'most_recent',
          { dateScope: 'previous_return_period' },
        ),
      ],
    }),
    line({
      xmlid: 'account_tax_report_line_km_due',
      code: 'KM_DUE',
      name: { en_US: 'Due tax for the month', fr: 'Taxe due pour le mois' },
      expressions: [
        expr(
          'account_tax_report_line_km_due_tax',
          'tax',
          'aggregation',
          'KM_OPERATIONS.tax - KM_PREPAYMENTS.tax - KM_CREDIT_REPORTED.tax',
          { subformula: 'if_above(KMF(0))' },
        ),
      ],
    }),
    line({
      xmlid: 'account_tax_report_line_km_credit_to_report',
      code: 'KM_TO_REPORT',
      name: {
        en_US: 'Credit balance to report for the next return',
        fr: 'Credit à reporter pour la prochaine déclaration',
      },
      expressions: [
        // The XML sets carryover_target eval="False"; the Char field stores it
        // as empty, which is null here.
        expr(
          'account_tax_report_line_km_credit_to_report_tax',
          'tax',
          'aggregation',
          'KM_PREPAYMENTS.tax + KM_CREDIT_REPORTED.tax - KM_OPERATIONS.tax',
          { subformula: 'if_above(KMF(0))' },
        ),
        expr(
          'account_tax_report_line_km_credit_to_report_carryover',
          '_carryover_tax',
          'aggregation',
          'KM_TO_REPORT.tax',
          { carryoverTarget: 'KM_CREDIT_REPORTED._applied_carryover_tax' },
        ),
      ],
    }),
  ],
};
