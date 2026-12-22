import type { TgReportLineSpec } from './report-spec';
import { bilingual as name, expression as expr } from './report-spec';

/**
 * Deductible and net side of l10n_tg's VAT report, in XML document order.
 *
 * Source: odoo-old/addons/l10n_tg/data/account_tax_report_data.xml:175-323.
 * Names are the XML name/name@fr pairs and formulas are verbatim.
 */
export const TG_REPORT_DEDUCTIBLE_LINES: readonly TgReportLineSpec[] = [
  {
    xmlid: 'account_tax_report_line_tg_deductible',
    code: 'TG_VAT_DEDUCT',
    name: name('16. Deductible VAT', '16. TVA Déductible'),
    hierarchyLevel: 0,
    expressions: [
      expr(
        'account_tax_report_line_tg_deductible_base_tag',
        'base',
        'aggregation',
        'TG_GOODS_SERVICE.base + TG_Assets.base',
      ),
      expr(
        'account_tax_report_line_tg_deductible_tax_tag',
        'tax',
        'aggregation',
        'TG_VAT_REPORTED.tax + TG_GOODS_SERVICE.tax + TG_Assets.tax - TG_ADD_RED.tax + TG_REIMBURSEMENT.tax',
      ),
    ],
  },
  {
    xmlid: 'account_tax_report_line_tg_deductible_reported',
    code: 'TG_VAT_REPORTED',
    name: name('17. VAT Reported', '17. TVA reportée'),
    parentXmlid: 'account_tax_report_line_tg_deductible',
    expressions: [
      expr(
        'account_tax_report_line_tg_deductible_reported_tax_tag',
        'tax',
        'aggregation',
        'TG_VAT_REPORTED._applied_carryover_tax',
      ),
      expr(
        'account_tax_report_line_tg_deductible_reported_tax_tag_carryover',
        '_applied_carryover_tax',
        'external',
        'most_recent',
        { dateScope: 'previous_return_period' },
      ),
    ],
  },
  {
    xmlid: 'account_tax_report_line_tg_deductible_goods_services',
    code: 'TG_GOODS_SERVICE',
    name: name(
      '18. On goods and services except assets',
      '18. Sur les biens et services exceptés les immobilisations',
    ),
    parentXmlid: 'account_tax_report_line_tg_deductible',
    expressions: [
      expr('account_tax_report_line_tg_goods_services_base_tag', 'base', 'tax_tags', 'TG_18_Base'),
      expr('account_tax_report_line_tg_goods_services_tax_tag', 'tax', 'tax_tags', 'TG_18'),
    ],
  },
  {
    xmlid: 'account_tax_report_line_tg_deductible_assets',
    code: 'TG_Assets',
    name: name('19. On assets', '19. Sur les immobilisations'),
    parentXmlid: 'account_tax_report_line_tg_deductible',
    expressions: [
      expr('account_tax_report_line_tg_assets_base_tag', 'base', 'tax_tags', 'TG_19_base'),
      expr('account_tax_report_line_tg_assets_tax_tag', 'tax', 'tax_tags', 'TG_19'),
    ],
  },
  {
    xmlid: 'account_tax_report_line_tg_deductible_complement',
    code: 'TG_ADD_RED',
    name: name('20. Additional reduction asked', '20. Complément de déduction demandé'),
    parentXmlid: 'account_tax_report_line_tg_deductible',
    expressions: [
      expr('account_tax_report_line_tg_complement_tax_tag', 'tax', 'external', 'sum', {
        subformula: 'editable',
      }),
    ],
  },
  {
    xmlid: 'account_tax_report_line_tg_deductible_reimbursement',
    code: 'TG_REIMBURSEMENT',
    name: name('21. Reimbursement', '21. Reversement à effectuer'),
    parentXmlid: 'account_tax_report_line_tg_deductible',
    expressions: [
      expr('account_tax_report_line_tg_reimbursement_tax_tag', 'tax', 'external', 'sum', {
        subformula: 'editable',
      }),
    ],
  },
  {
    xmlid: 'account_tax_report_line_tg_net_vat',
    code: 'TG_NET_VAT',
    name: name('23. Net VAT', '23. TVA Nette'),
    hierarchyLevel: 0,
    expressions: [
      expr(
        'account_tax_report_line_tg_net_vat_tax_tag',
        'tax',
        'aggregation',
        'TG_SALES.tax - TG_VAT_DEDUCT.tax',
      ),
    ],
  },
  {
    xmlid: 'account_tax_report_line_tg_to_pay',
    code: 'TG_TO_PAY',
    name: name('26. Net vat to pay', '26. TVA nette à payer'),
    parentXmlid: 'account_tax_report_line_tg_net_vat',
    expressions: [
      expr(
        'account_tax_report_line_tg_to_pay_tax_tag',
        'tax',
        'aggregation',
        'TG_SALES.tax - TG_VAT_DEDUCT.tax',
        { subformula: 'if_above(XOF(0))' },
      ),
    ],
  },
  {
    xmlid: 'account_tax_report_line_tg_to_report',
    code: 'TG_REPORT',
    name: name('27. Credit to report', '27. Crédit à reporter'),
    parentXmlid: 'account_tax_report_line_tg_net_vat',
    expressions: [
      expr(
        'account_tax_report_line_tg_to_report_tax_tag',
        'tax',
        'aggregation',
        'TG_VAT_DEDUCT.tax - TG_SALES.tax',
        { subformula: 'if_above(XOF(0))' },
      ),
      expr(
        'account_tax_report_line_tg_to_report_tax_carryover',
        '_carryover_tax',
        'aggregation',
        'TG_REPORT.tax',
        { carryoverTarget: 'TG_VAT_REPORTED._applied_carryover_tax' },
      ),
    ],
  },
];
