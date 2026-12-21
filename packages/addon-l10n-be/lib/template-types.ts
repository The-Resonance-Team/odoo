// Shared shapes of the Belgium chart-template defaults.
//
// Source: odoo-old/addons/l10n_be/models/template_be.py and its child
// templates (Odoo 20 @ 67611077d3ee). Kept apart from the data modules so
// template-defaults, template-accounts and template-operations never form a
// dependency cycle.
import type { BeTranslatedText } from './bundle';

/** A template default's target model, referenced by its Odoo xmlid. */
export type BeTemplateRefModel =
  | 'account.account'
  | 'account.tax'
  | 'account.fiscal.position'
  | 'res.country';

/** One value of a chart-template default. */
export type BeTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean | number }
  | { readonly kind: 'text'; readonly value: BeTranslatedText }
  | { readonly kind: 'ref'; readonly model: BeTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type BeTemplateFieldValues = Readonly<Record<string, BeTemplateDefaultValue>>;
