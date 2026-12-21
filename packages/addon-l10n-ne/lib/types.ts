/** Shared types of the Niger localization data surfaces. */

/**
 * A translatable Odoo string. Keys are Odoo language codes: `en_US` is the
 * English source and `fr_FR` the French translation (`name@fr` CSV columns
 * or i18n/fr.po). A missing key means Odoo has no translation for it.
 */
export interface NeTranslatedText {
  readonly en_US?: string;
  readonly fr_FR?: string;
}

/** The two chart templates the l10n_ne addon defines. */
export type NeChartCode = 'ne' | 'ne_syscebnl';
