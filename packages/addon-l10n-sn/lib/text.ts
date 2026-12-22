/**
 * A translated Odoo text value, keyed by locale.
 *
 * Odoo data files append a translation suffix to a field name: `name@fr` in a
 * CSV template row or a `<field name="name@fr">` element in XML. This port
 * records the French suffix under the `fr_FR` locale and the untranslated
 * value under `en_US`, the same locale-keyed shape as the other localization
 * packages. An absent locale means the source carries no translation for it.
 */
export interface TranslatedText {
  readonly en_US?: string;
  readonly fr_FR?: string;
}
