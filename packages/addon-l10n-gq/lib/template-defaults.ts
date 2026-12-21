import {
  gqTemplateBundle,
  type GqTemplateBundle,
  type GqTemplateCode,
  type GqTranslatedText,
} from './bundle';
import { GqPortError } from './errors';

/**
 * Chart-template defaults of l10n_gq models/template_gq.py (30 lines) and
 * models/template_gq_syscebnl.py (30 lines) as pure data.
 *
 * Odoo keys _get_gq_res_company by self.env.company.id (template_gq.py:19);
 * the mapping targets the company being loaded, so the id is the caller's.
 * The parent templates syscohada/syscebnl and the account rows they bring are
 * not ported here (l10n_syscohada has no package in this repo).
 *
 * The `_()` translations are not ported: only strings present in the addon
 * data (the CSV/XML translation columns) are recorded; the i18n/*.po files
 * are out of scope.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type GqTemplateRefModel = 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type GqTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: GqTranslatedText }
  | { readonly kind: 'ref'; readonly model: GqTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type GqTemplateFieldValues = Readonly<Record<string, GqTemplateDefaultValue>>;

/**
 * _get_gq_account_account / _get_gq_syscebnl_account_account: the account rows
 * are not this addon's data. _parse_csv (chart_template.py:1346-1401) walks
 * the parent chain in reverse and reads every existing file for the module; in
 * l10n_syscohada only the parent chart file exists, so gq reads
 * account.account-syscohada.csv and gq_syscebnl reads
 * account.account-syscebnl.csv. The rows themselves are out of scope.
 */
export interface GqAccountTemplateSource {
  readonly model: 'account.account';
  readonly module: 'l10n_syscohada';
  readonly requestedTemplate: GqTemplateCode;
  /** Existing files _parse_csv opens, in chain order (chart_template.py:1368-1372). */
  readonly filesRead: readonly string[];
}

export interface GqChartTemplateDefaults {
  readonly code: GqTemplateCode;
  readonly name: GqTranslatedText;
  /** Parent chart template code, loaded before this one and not ported. */
  readonly parent: string;
  /** `code_digits`: account codes are padded to 6. */
  readonly codeDigits: string;
  readonly company: GqTemplateFieldValues;
  readonly accounts: GqAccountTemplateSource;
}

const ref = (model: GqTemplateRefModel, xmlid: string): GqTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

interface TemplateData {
  readonly name: GqTranslatedText;
  readonly parent: string;
  readonly company: GqTemplateFieldValues;
  readonly filesRead: readonly string[];
}

const TEMPLATE_DATA: Readonly<Record<GqTemplateCode, TemplateData>> = {
  gq: {
    // _get_gq_template_data, template_gq.py:8-14
    name: { en_US: 'SYSCOHADA for Companies' },
    parent: 'syscohada',
    // _get_gq_res_company, template_gq.py:16-26
    company: {
      accountFiscalCountryId: ref('res.country', 'base.gq'),
      accountSaleTaxId: ref('account.tax', 'tva_sale_15'),
      accountPurchaseTaxId: ref('account.tax', 'tva_purchase_15'),
    },
    // _get_gq_account_account, template_gq.py:28-30
    filesRead: ['account.account-syscohada.csv'],
  },
  gq_syscebnl: {
    // _get_gq_syscebnl_template_data, template_gq_syscebnl.py:8-14
    name: { en_US: 'SYSCEBNL for Associations' },
    parent: 'syscebnl',
    // _get_gq_syscebnl_res_company, template_gq_syscebnl.py:16-26
    company: {
      accountFiscalCountryId: ref('res.country', 'base.gq'),
      accountSaleTaxId: ref('account.tax', 'syscebnl_tva_sale_15'),
      accountPurchaseTaxId: ref('account.tax', 'syscebnl_tva_purchase_15'),
    },
    // _get_gq_syscebnl_account_account, template_gq_syscebnl.py:28-30
    filesRead: ['account.account-syscebnl.csv'],
  },
};

/**
 * Every default of one GQ chart template with its xmlid target, from
 * template_gq.py:8-30 (gq) and template_gq_syscebnl.py:8-30 (gq_syscebnl).
 * The bundle argument exists for the fail-closed check: with the shipped
 * bundle every target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function gqChartTemplateDefaults(
  code: GqTemplateCode = 'gq',
  bundle: GqTemplateBundle = gqTemplateBundle(code),
): GqChartTemplateDefaults {
  const data = TEMPLATE_DATA[code];
  const defaults: GqChartTemplateDefaults = {
    code,
    name: data.name,
    parent: data.parent,
    codeDigits: '6',
    company: data.company,
    accounts: {
      model: 'account.account',
      module: 'l10n_syscohada',
      requestedTemplate: code,
      filesRead: data.filesRead,
    },
  };
  assertGqTemplateTargets(defaults, bundle);
  return defaults;
}

function assertGqTemplateTargets(
  defaults: GqChartTemplateDefaults,
  bundle: GqTemplateBundle,
): void {
  // base.gq is evidenced by the tax groups' computed country
  // (account_tax.py:48-51) and by the National fiscal position's country_id.
  const known: Readonly<Record<GqTemplateRefModel, ReadonlySet<string>>> = {
    'account.tax': new Set(bundle.taxes.map((row) => row.xmlid)),
    'res.country': new Set([
      ...bundle.taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`),
      ...bundle.fiscalPositions.flatMap((row) =>
        row.countryCode === null ? [] : [`base.${row.countryCode.toLowerCase()}`],
      ),
    ]),
  };
  for (const [field, value] of Object.entries(defaults.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new GqPortError(
        'unknown_template_default_target',
        `unknown_template_default_target: company.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
}
