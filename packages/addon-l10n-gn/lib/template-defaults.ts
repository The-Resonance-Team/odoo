import {
  GN_CHARTS,
  GN_FISCAL_COUNTRY_CODE,
  type GnTaxDefinition,
  type GnTemplateCode,
  type GnTranslatedText,
} from './bundle';
import { GnDataError } from './errors';

/**
 * Chart-template defaults of l10n_gn as pure data.
 *
 * The loader remains the only writer; this module only exposes the mapping a
 * caller applies to res.company (the Company/CompanyAccount sidecars). Keys are
 * the Prisma field names of those rows (the Odoo source name is the snake_case
 * form of the same words). Odoo keys _get_gn_res_company by
 * self.env.company.id; the mapping targets the company being loaded, so the id
 * is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type GnTemplateRefModel = 'account.tax' | 'res.country';

/** One value of a chart-template default: a reference to a record xmlid. */
export interface GnTemplateDefaultValue {
  readonly kind: 'ref';
  readonly model: GnTemplateRefModel;
  readonly xmlid: string;
}

/** A row's field-name to default-value mapping. */
export type GnTemplateFieldValues = Readonly<Record<string, GnTemplateDefaultValue>>;

/**
 * Where _get_gn_account_account reads its account rows: _parse_csv of the chart
 * template's own code from l10n_syscohada (template_gn.py:28-30). l10n_gn ships
 * no account.account CSV, so _parse_csv falls back to the parent template's
 * file (chart_template.py:1347-1400, FileNotFoundError is caught).
 */
export interface GnAccountSource {
  readonly templateCode: GnTemplateCode;
  readonly model: 'account.account';
  readonly module: 'l10n_syscohada';
}

/** One GN chart template: its header, its company overrides and its account source. */
export interface GnChartTemplateDefaults {
  readonly templateCode: GnTemplateCode;
  /** Odoo template data 'name' (translated with _(); only the en_US msgid is known). */
  readonly name: GnTranslatedText;
  /** Parent chart whose defaults apply first (Odoo template data 'parent'). */
  readonly parentTemplateCode: 'syscohada' | 'syscebnl';
  /** Odoo template data 'code_digits': account codes are padded to this width. */
  readonly codeDigits: string;
  /** Only the fields _get_gn*_res_company updates on top of the parent's values. */
  readonly companyOverrides: GnTemplateFieldValues;
  readonly accountSource: GnAccountSource;
}

const tax = (xmlid: string): GnTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});

const country = (): GnTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid: `base.${GN_FISCAL_COUNTRY_CODE.toLowerCase()}`,
});

/**
 * Template data and company overrides of the 'gn' chart
 * (l10n_gn/models/template_gn.py:8-30): name 'SYSCOHADA for Companies', parent
 * 'syscohada', 6 code digits, fiscal country Guinea and the 18% sale and
 * purchase-goods taxes. Every tax target is checked against the tax bundle; a
 * missing one throws a typed unknown_template_default_target instead of
 * returning a dangling default.
 */
export function gnTemplateDefaults(
  taxes: readonly GnTaxDefinition[] = GN_CHARTS.gn.taxes,
): GnChartTemplateDefaults {
  return chartDefaults(
    'gn',
    { en_US: 'SYSCOHADA for Companies' },
    'syscohada',
    'tva_sale_18',
    'tva_purchase_good_18',
    taxes,
  );
}

/**
 * Template data and company overrides of the 'gn_syscebnl' chart
 * (l10n_gn/models/template_gn_syscebnl.py:8-30): name 'SYSCEBNL for
 * Associations', parent 'syscebnl', 6 code digits, fiscal country Guinea and
 * the 18% sale and purchase-goods taxes of the association chart.
 */
export function gnSyscebnlTemplateDefaults(
  taxes: readonly GnTaxDefinition[] = GN_CHARTS.gn_syscebnl.taxes,
): GnChartTemplateDefaults {
  return chartDefaults(
    'gn_syscebnl',
    { en_US: 'SYSCEBNL for Associations' },
    'syscebnl',
    'syscebnl_tva_sale_18',
    'syscebnl_tva_purchase_good_18',
    taxes,
  );
}

function chartDefaults(
  templateCode: GnTemplateCode,
  name: GnTranslatedText,
  parentTemplateCode: 'syscohada' | 'syscebnl',
  saleTaxXmlid: string,
  purchaseTaxXmlid: string,
  taxes: readonly GnTaxDefinition[],
): GnChartTemplateDefaults {
  const companyOverrides: GnTemplateFieldValues = {
    accountFiscalCountryId: country(),
    accountSaleTaxId: tax(saleTaxXmlid),
    accountPurchaseTaxId: tax(purchaseTaxXmlid),
  };
  const known = new Set(taxes.map((row) => row.xmlid));
  for (const [field, value] of Object.entries(companyOverrides)) {
    if (value.kind !== 'ref' || value.model !== 'account.tax') continue;
    if (!known.has(value.xmlid)) {
      throw new GnDataError(
        'unknown_template_default_target',
        `unknown_template_default_target: ${templateCode}.company.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
  return {
    templateCode,
    name,
    parentTemplateCode,
    codeDigits: '6',
    companyOverrides,
    accountSource: { templateCode, model: 'account.account', module: 'l10n_syscohada' },
  };
}
