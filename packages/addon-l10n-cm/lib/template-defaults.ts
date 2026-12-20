import {
  CM_COUNTRY_CODE,
  cmChartBundle,
  type CmChartBundle,
  type CmChartCode,
  type CmTranslatedText,
} from './bundle';
import { CmDataError } from './errors';

/**
 * Chart-template defaults of l10n_cm's template_cm.py and
 * template_cm_syscebnl.py as pure data.
 *
 * The addon defines no loader of its own: these are the values Odoo's
 * account.chart.template applies when it loads the `cm` (companies,
 * SYSCOHADA) or `cm_syscebnl` (associations, SYSCEBNL) template. Keys are the
 * camelCase form of the Odoo field names (the repository's Prisma field
 * naming); references are template xmlids, never database ids.
 *
 * Only what l10n_cm itself contributes is represented. Both res.company
 * methods start from the parent chart's values (super()._get_syscohada_res_company())
 * and both account methods parse the parent chart's account CSV first; the
 * parent charts belong to l10n_syscohada, which this package does not port.
 *
 * Source: template_cm.py:8-35 and template_cm_syscebnl.py:8-30. The French
 * template names come from i18n/fr.po:63-70.
 */

/** The model of a template reference, named by its Odoo xmlid. */
export type CmTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type CmTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: CmTranslatedText }
  | { readonly kind: 'ref'; readonly model: CmTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type CmTemplateFieldValues = Readonly<Record<string, CmTemplateDefaultValue>>;

/** One chart template's declarative defaults. */
export interface CmChartTemplate {
  readonly code: CmChartCode;
  /** `_get_cm_template_data` / `_get_cm_syscebnl_template_data` name. */
  readonly name: CmTranslatedText;
  /** The parent chart template the defaults extend. */
  readonly parent: string;
  /** Account codes are padded to 6 digits. */
  readonly codeDigits: string;
  /** The res.company values the addon itself sets. */
  readonly company: CmTemplateFieldValues;
  /** The account.account values the addon itself sets, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, CmTemplateFieldValues>>;
}

/**
 * Data a caller can vouch for or substitute. The parent chart's accounts are
 * not part of this addon, so account references are only checked when the
 * caller supplies the parent chart's account xmlids; the bundle seam exists so
 * an inconsistent bundle can be checked for the fail-closed error.
 */
export interface CmTemplateEvidence {
  /** The chart bundle the tax references are checked against; defaults to the shipped one. */
  readonly bundle?: CmChartBundle;
  readonly accountXmlids?: ReadonlySet<string>;
}

const ref = (model: CmTemplateRefModel, xmlid: string): CmTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

const templates: Readonly<Record<CmChartCode, CmChartTemplate>> = {
  // template_cm.py:8-35
  cm: {
    code: 'cm',
    // template_cm.py:11, i18n/fr.po:69-70
    name: { en_US: 'SYSCOHADA for Companies', fr: 'SYSCOHADA pour Sociétés' },
    // template_cm.py:12
    parent: 'syscohada',
    // template_cm.py:13
    codeDigits: '6',
    company: {
      // template_cm.py:21
      accountFiscalCountryId: ref('res.country', 'base.cm'),
      // template_cm.py:22
      accountSaleTaxId: ref('account.tax', 'tva_sale_19_25'),
      // template_cm.py:23
      accountPurchaseTaxId: ref('account.tax', 'tva_purchase_good_19_25'),
      // template_cm.py:24
      accountStockValuationId: ref('account.account', 'pcg_382'),
    },
    accounts: {
      // template_cm.py:32-35: the parent CSV row pcg_382 gets two more values.
      pcg_382: {
        accountStockExpenseId: ref('account.account', 'pcg_6021'),
        accountStockVariationId: ref('account.account', 'pcg_6032'),
      },
    },
  },
  // template_cm_syscebnl.py:8-30
  cm_syscebnl: {
    code: 'cm_syscebnl',
    // template_cm_syscebnl.py:11, i18n/fr.po:63-64
    name: { en_US: 'SYSCEBNL for Associations', fr: 'SYSCEBNL pour Associations' },
    // template_cm_syscebnl.py:12
    parent: 'syscebnl',
    // template_cm_syscebnl.py:13
    codeDigits: '6',
    company: {
      // template_cm_syscebnl.py:21
      accountFiscalCountryId: ref('res.country', 'base.cm'),
      // template_cm_syscebnl.py:22
      accountSaleTaxId: ref('account.tax', 'syscebnl_tva_sale_19_25'),
      // template_cm_syscebnl.py:23
      accountPurchaseTaxId: ref('account.tax', 'syscebnl_tva_purchase_good_19_25'),
    },
    // template_cm_syscebnl.py:30 only parses the parent CSV; no override.
    accounts: {},
  },
};

/**
 * The defaults of one Cameroon chart template. Tax references are checked
 * against the chart's own bundle and the fiscal country against
 * CM_COUNTRY_CODE, so an inconsistent template throws a typed
 * `unknown_template_default_target`; account references are checked only when
 * `evidence.accountXmlids` is supplied.
 */
export function cmChartTemplateDefaults(
  code: CmChartCode,
  evidence: CmTemplateEvidence = {},
): CmChartTemplate {
  const template = templates[code];
  if (!template) {
    throw new CmDataError('unknown_chart', 'unknown_chart: ' + String(code));
  }
  assertCmTemplateTargets(template, evidence);
  return template;
}

function assertCmTemplateTargets(template: CmChartTemplate, evidence: CmTemplateEvidence): void {
  const chart = evidence.bundle ?? cmChartBundle(template.code);
  const taxXmlids = new Set(chart.taxes.map((row) => row.xmlid));
  const countryXmlid = 'base.' + CM_COUNTRY_CODE.toLowerCase();
  const visit = (where: string, fields: CmTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      const known =
        value.model === 'account.tax'
          ? taxXmlids.has(value.xmlid)
          : value.model === 'res.country'
            ? value.xmlid === countryXmlid
            : evidence.accountXmlids === undefined || evidence.accountXmlids.has(value.xmlid);
      if (!known) {
        throw new CmDataError(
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
  };
  visit('company', template.company);
  for (const [xmlid, fields] of Object.entries(template.accounts)) {
    visit('accounts.' + xmlid, fields);
  }
}
