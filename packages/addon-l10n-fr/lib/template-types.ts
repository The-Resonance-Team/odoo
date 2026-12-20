/**
 * Types for the French chart-template defaults.
 *
 * The defaults are the pure data of Odoo 20 `l10n_fr_account`'s
 * `template_*.py` files: mappings a caller applies to res.company,
 * account.account and account.journal rows. The ORM loader that applies them
 * is out of scope (see docs/diff/l10n-fr.md).
 */

/** A translated text with the locales the Odoo source carries. */
export interface FrTranslatedText {
  readonly en_US?: string;
  readonly fr_FR?: string;
}

/** A template default's target model, referenced by its Odoo xmlid. */
export type FrTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type FrTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | number | boolean }
  | { readonly kind: 'text'; readonly value: FrTranslatedText }
  | { readonly kind: 'ref'; readonly model: FrTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type FrTemplateFieldValues = Readonly<Record<string, FrTemplateDefaultValue>>;

/** The Odoo template codes this package covers. */
export type FrTemplateCode = 'fr' | 'fr_comp' | 'fr_asso' | 'gf' | 'gp' | 'mc' | 'mq' | 're' | 'yt';

/** The `@template(...)` header of one chart template. */
export interface FrTemplateHeader {
  readonly code: FrTemplateCode;
  readonly name: FrTranslatedText | null;
  readonly parent: FrTemplateCode | null;
  /** Odoo's `sequence`; null when the template data does not set it. */
  readonly sequence: number | null;
  readonly visible: boolean | null;
  /** `code_digits` as Odoo consumes it (`int(...)`, default 6). */
  readonly codeDigits: string;
}

/** Everything `template_*.py` declares for one template code. */
export interface FrChartTemplateDefaults {
  readonly template: FrTemplateHeader;
  /** `_get_<code>_res_company`, keyed by Odoo field name. */
  readonly company: FrTemplateFieldValues;
  /** `_get_<code>_account_account`, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, FrTemplateFieldValues>>;
  /** `_get_<code>_account_journal`, keyed by journal xmlid. */
  readonly journals: Readonly<Record<string, FrTemplateFieldValues>>;
}
