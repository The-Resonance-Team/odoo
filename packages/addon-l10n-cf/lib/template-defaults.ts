import {
  SYSCOHADA_ACCOUNTS,
  SYSCEBNL_ACCOUNTS,
  syscebnlTemplateDefaults,
  syscohadaTemplateDefaults,
  type AccountDefinition,
  type TemplateDefaultValue as ParentTemplateDefaultValue,
} from '@odoo/addon-l10n-syscohada';
import {
  CF_COUNTRY_CODE,
  cfChartBundle,
  type CfChartBundle,
  type CfChartCode,
  type CfTranslatedText,
} from './bundle';
import { CfDataError } from './errors';

/**
 * Chart-template defaults of l10n_cf's template_cf.py and
 * template_cf_syscebnl.py as pure data.
 *
 * The addon defines no loader of its own: these are the values Odoo's
 * account.chart.template applies when it loads the `cf` (companies,
 * SYSCOHADA) or `cf_syscebnl` (associations, SYSCEBNL) template. Keys are the
 * camelCase form of the Odoo field names (the repository's Prisma field
 * naming); references are template xmlids, never database ids.
 *
 * `company` is the value the Odoo method returns: the parent chart's mapping
 * (`super()._get_syscohada_res_company()`) updated with the CF overrides, so
 * parent keys keep their position and the three overrides are appended
 * (Python dict.update). `companyOverrides` is only the `.update(...)`
 * argument. Odoo keys the mapping by `self.env.company.id`; the id belongs to
 * the caller, so it is not part of the data.
 *
 * Source: template_cf.py:8-30 and template_cf_syscebnl.py:8-30. The French
 * template names come from i18n/fr.po:63-70.
 */

/** The model of a template reference, named by its Odoo xmlid. */
export type CfTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type CfTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: CfTranslatedText }
  | { readonly kind: 'ref'; readonly model: CfTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type CfTemplateFieldValues = Readonly<Record<string, CfTemplateDefaultValue>>;

/** The parent-module CSV an account.account template method parses. */
export interface CfAccountSource {
  readonly module: 'l10n_syscohada';
  readonly template: CfChartCode;
  readonly model: 'account.account';
}

/** One chart template's declarative defaults. */
export interface CfChartTemplate {
  readonly code: CfChartCode;
  /** `_get_cf_template_data` / `_get_cf_syscebnl_template_data` name. */
  readonly name: CfTranslatedText;
  /** The parent chart template the defaults extend. */
  readonly parent: 'syscohada' | 'syscebnl';
  /** Account codes are padded to 6 digits. */
  readonly codeDigits: string;
  /** The complete res.company mapping: parent values plus `companyOverrides`. */
  readonly company: CfTemplateFieldValues;
  /** Only the res.company values l10n_cf sets itself. */
  readonly companyOverrides: CfTemplateFieldValues;
  /** The account.account rows the method loads: the parent chart's CSV. */
  readonly accounts: readonly AccountDefinition[];
  readonly accountSource: CfAccountSource;
}

const ref = (model: CfTemplateRefModel, xmlid: string): CfTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/** The parent chart's company mapping in this package's value type. */
const fromParent = (
  fields: Readonly<Record<string, ParentTemplateDefaultValue>>,
): CfTemplateFieldValues =>
  Object.fromEntries(
    Object.entries(fields).map(([field, value]) => [
      field,
      value.kind === 'literal'
        ? { kind: 'literal', value: value.value }
        : { kind: 'ref', model: value.model, xmlid: value.xmlid },
    ]),
  );

interface CfTemplateHeader {
  readonly name: CfTranslatedText;
  readonly parent: 'syscohada' | 'syscebnl';
  readonly accounts: readonly AccountDefinition[];
  readonly accountSource: CfAccountSource;
}

const headers: Readonly<Record<CfChartCode, CfTemplateHeader>> = {
  // template_cf.py:8-14 and :28-30
  cf: {
    name: { en_US: 'SYSCOHADA for Companies', fr: 'SYSCOHADA pour Sociétés' },
    parent: 'syscohada',
    accounts: SYSCOHADA_ACCOUNTS,
    accountSource: { module: 'l10n_syscohada', template: 'cf', model: 'account.account' },
  },
  // template_cf_syscebnl.py:8-14 and :28-30
  cf_syscebnl: {
    name: { en_US: 'SYSCEBNL for Associations', fr: 'SYSCEBNL pour Associations' },
    parent: 'syscebnl',
    accounts: SYSCEBNL_ACCOUNTS,
    accountSource: { module: 'l10n_syscohada', template: 'cf_syscebnl', model: 'account.account' },
  },
};

const overrides: Readonly<Record<CfChartCode, CfTemplateFieldValues>> = {
  // template_cf.py:19-25
  cf: {
    accountFiscalCountryId: ref('res.country', 'base.cf'),
    accountSaleTaxId: ref('account.tax', 'tva_sale_19'),
    accountPurchaseTaxId: ref('account.tax', 'tva_purchase_19'),
  },
  // template_cf_syscebnl.py:19-25
  cf_syscebnl: {
    accountFiscalCountryId: ref('res.country', 'base.cf'),
    accountSaleTaxId: ref('account.tax', 'syscebnl_tva_sale_19'),
    accountPurchaseTaxId: ref('account.tax', 'syscebnl_tva_purchase_19'),
  },
};

/**
 * Evidence a caller can substitute. The chart bundle is the one the tax
 * references are checked against; it defaults to the shipped bundle and exists
 * so an inconsistent bundle can be checked for the fail-closed error.
 */
export interface CfTemplateEvidence {
  readonly bundle?: CfChartBundle;
}

/**
 * The defaults of one Central African Republic chart template. The company
 * mapping is the parent chart's (addon-l10n-syscohada) with the CF overrides
 * applied; every reference is checked fail-closed against the parent chart's
 * accounts, this chart's taxes and base.cf, so an inconsistent template throws
 * a typed `unknown_template_default_target` instead of returning a dangling
 * default.
 */
export function cfChartTemplateDefaults(
  code: CfChartCode,
  evidence: CfTemplateEvidence = {},
): CfChartTemplate {
  const header = headers[code];
  if (!header) {
    throw new CfDataError('unknown_chart', 'unknown_chart: ' + String(code));
  }
  const companyOverrides = overrides[code];
  const parentCompany = fromParent(
    code === 'cf' ? syscohadaTemplateDefaults().company : syscebnlTemplateDefaults().company,
  );
  const template: CfChartTemplate = {
    code,
    ...header,
    codeDigits: '6',
    company: { ...parentCompany, ...companyOverrides },
    companyOverrides,
  };
  assertCfTemplateTargets(template, evidence.bundle ?? cfChartBundle(template.code));
  return template;
}

function assertCfTemplateTargets(template: CfChartTemplate, chart: CfChartBundle): void {
  const taxXmlids = new Set(chart.taxes.map((row) => row.xmlid));
  const accountXmlids = new Set(template.accounts.map((row) => row.xmlid));
  const countryXmlid = 'base.' + CF_COUNTRY_CODE.toLowerCase();
  for (const [where, fields] of [
    ['company', template.company],
    ['companyOverrides', template.companyOverrides],
  ] as const) {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      const known =
        value.model === 'account.tax'
          ? taxXmlids.has(value.xmlid)
          : value.model === 'res.country'
            ? value.xmlid === countryXmlid
            : accountXmlids.has(value.xmlid);
      if (!known) {
        throw new CfDataError(
          'unknown_template_default_target',
          'unknown_template_default_target: ' +
            template.code +
            '.' +
            where +
            '.' +
            field +
            ' -> ' +
            value.model +
            ' ' +
            value.xmlid,
        );
      }
    }
  }
}
