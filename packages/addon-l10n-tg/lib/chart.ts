import { TgChartError } from './errors';
import { TG_FISCAL_POSITIONS, TG_SYSCEBNL_FISCAL_POSITIONS } from './fiscal-positions';
import { TG_SYSCEBNL_TAX_GROUPS, TG_TAX_GROUPS } from './tax-groups';
import { TG_SYSCEBNL_TAXES } from './taxes-syscebnl';
import { TG_TAXES } from './taxes-tg';
import type { TgFiscalPositionRow, TgTaxGroupRow, TgTaxRow, TgTranslatedText } from './types';

/** Chart template codes declared by l10n_tg. */
export type TgChartCode = 'tg' | 'tg_syscebnl';

/** Parent chart template codes the TG templates extend. */
export type TgParentChartCode = 'syscohada' | 'syscebnl';

/** The account.account source of a chart template. */
export interface TgAccountSource {
  readonly module: string;
  readonly templateCode: TgChartCode;
  readonly model: 'account.account';
}

/**
 * res.company values set by l10n_tg on top of the parent template.
 *
 * The parent values (l10n_syscohada template_syscohada.py:16-32 and
 * template_syscebnl.py:17-35) are merged first by _get_tg_res_company; this
 * package does not port the parent addon, so only the TG overrides are
 * represented.
 */
export interface TgCompanyDefaults {
  readonly accountFiscalCountryId: string;
  readonly accountSaleTaxId: string;
  readonly accountPurchaseTaxId: string;
}

/** One chart template declaration with its tax data. */
export interface TgChart {
  readonly code: TgChartCode;
  readonly name: TgTranslatedText;
  readonly parent: TgParentChartCode;
  readonly codeDigits: string;
  /** res.country code of the manifest country and the company fiscal country. */
  readonly countryCode: string;
  readonly accountSource: TgAccountSource;
  readonly company: TgCompanyDefaults;
  readonly taxGroups: readonly TgTaxGroupRow[];
  readonly taxes: readonly TgTaxRow[];
  readonly fiscalPositions: readonly TgFiscalPositionRow[];
}

const CHARTS: Readonly<Record<TgChartCode, TgChart>> = {
  tg: verifyChart({
    code: 'tg',
    // template_tg.py:8-14 (_get_tg_template_data); fr.po:58-59.
    name: { en_US: 'SYSCOHADA for Companies', fr_FR: 'SYSCOHADA pour Sociétés' },
    parent: 'syscohada',
    codeDigits: '6',
    countryCode: 'TG',
    // template_tg.py:28-30 delegates account.account to l10n_syscohada's CSV.
    accountSource: { module: 'l10n_syscohada', templateCode: 'tg', model: 'account.account' },
    // template_tg.py:16-26 (_get_tg_res_company).
    company: {
      accountFiscalCountryId: 'base.tg',
      accountSaleTaxId: 'tva_sale_18',
      accountPurchaseTaxId: 'tva_purchase_good_18',
    },
    taxGroups: TG_TAX_GROUPS,
    taxes: TG_TAXES,
    fiscalPositions: TG_FISCAL_POSITIONS,
  }),
  tg_syscebnl: verifyChart({
    code: 'tg_syscebnl',
    // template_tg_syscebnl.py:8-14 (_get_tg_syscebnl_template_data); fr.po:52-53.
    name: { en_US: 'SYSCEBNL for Associations', fr_FR: 'SYSCEBNL pour Associations' },
    parent: 'syscebnl',
    codeDigits: '6',
    countryCode: 'TG',
    // template_tg_syscebnl.py:28-30 delegates account.account to l10n_syscohada.
    accountSource: {
      module: 'l10n_syscohada',
      templateCode: 'tg_syscebnl',
      model: 'account.account',
    },
    // template_tg_syscebnl.py:16-26 (_get_tg_syscebnl_res_company).
    company: {
      accountFiscalCountryId: 'base.tg',
      accountSaleTaxId: 'syscebnl_tva_sale_18',
      accountPurchaseTaxId: 'syscebnl_tva_purchase_good_18',
    },
    taxGroups: TG_SYSCEBNL_TAX_GROUPS,
    taxes: TG_SYSCEBNL_TAXES,
    fiscalPositions: TG_SYSCEBNL_FISCAL_POSITIONS,
  }),
};

/** The SYSCOHADA (companies) TG chart. */
export const TG_CHART: TgChart = CHARTS.tg;

/** The SYSCEBNL (associations) TG chart. */
export const TG_SYSCEBNL_CHART: TgChart = CHARTS.tg_syscebnl;

/**
 * Returns the chart for a template code.
 *
 * Odoo's _get_chart_template_mapping returns nothing for an unknown code and
 * the caller then fails; here that is a typed TgChartError.
 */
export function tgChart(code: string): TgChart {
  if (!Object.hasOwn(CHARTS, code)) {
    throw new TgChartError('unknown_chart_template', `unknown_chart_template: ${code}`);
  }
  return CHARTS[code as TgChartCode];
}

/**
 * Fail-closed reference check of one chart.
 *
 * Odoo resolves these references through ref() while loading and logs a
 * warning (or raises) when one is missing
 * (account/models/chart_template.py:620-660); the port refuses the bundle
 * instead. Account references stay unvalidated: the accounts come from the
 * unported l10n_syscohada CSV.
 */
function verifyChart(chart: TgChart): TgChart {
  const taxXmlids = new Set(chart.taxes.map((tax) => tax.xmlid));
  const groupXmlids = new Set(chart.taxGroups.map((group) => group.xmlid));
  const positionXmlids = new Set(chart.fiscalPositions.map((position) => position.xmlid));
  const checkTax = (where: string, xmlid: string): void => {
    if (!taxXmlids.has(xmlid)) {
      throw new TgChartError(
        'unknown_tax_reference',
        `unknown_tax_reference: ${where} -> ${xmlid}`,
      );
    }
  };
  checkTax('company.accountSaleTaxId', chart.company.accountSaleTaxId);
  checkTax('company.accountPurchaseTaxId', chart.company.accountPurchaseTaxId);
  for (const tax of chart.taxes) {
    if (tax.taxGroupXmlid !== null && !groupXmlids.has(tax.taxGroupXmlid)) {
      throw new TgChartError(
        'unknown_tax_group_reference',
        `unknown_tax_group_reference: tax.${tax.xmlid} -> ${tax.taxGroupXmlid}`,
      );
    }
    for (const position of tax.fiscalPositionXmlids) {
      if (!positionXmlids.has(position)) {
        throw new TgChartError(
          'unknown_fiscal_position_reference',
          `unknown_fiscal_position_reference: tax.${tax.xmlid} -> ${position}`,
        );
      }
    }
    for (const original of tax.originalTaxXmlids) {
      checkTax(`tax.${tax.xmlid}.originalTaxIds`, original);
    }
  }
  return chart;
}
