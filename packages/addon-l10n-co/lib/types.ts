/**
 * A translated text. `en_US` is the template source value; `es_419` is the
 * CSV `@es` column (generic Spanish, account chart_template.py:1522-1543),
 * and es_419 is the only Spanish locale the l10n_co module ships.
 */
export interface CoTranslatedText {
  readonly en_US?: string;
  readonly es_419?: string;
}
