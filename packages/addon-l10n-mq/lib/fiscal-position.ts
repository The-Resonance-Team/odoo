/**
 * The Martinique rows of l10n_fr_account's fiscal position template
 * (l10n_fr_account/data/template/account.fiscal.position-fr.csv).
 *
 * These are template data, not loaded records: the ORM/CSV loader stays out of
 * scope. Martinique is reached through the France-Monaco-DROM group position;
 * its own country-specific position is created inactive.
 */

/** A translated template value: en_US is the msgid, fr_FR the French translation. */
export interface TranslatedText {
  readonly en_US: string;
  readonly fr_FR: string;
}

/** One row of a chart template's fiscal position CSV. */
export interface FiscalPositionTemplateRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: TranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryXmlid: string | null;
  readonly countryGroupXmlid: string | null;
  readonly active: boolean;
}

/**
 * The group position that applies to Martinique (csv line 2): it targets
 * l10n_fr.fr_and_mc_and_drom, whose members include MQ
 * (l10n_fr/data/res_country_data.xml:10-24).
 */
export const FR_MC_DROM_DOMESTIC_FISCAL_POSITION: FiscalPositionTemplateRow = {
  xmlid: 'l10n_fr_account.fiscal_position_template_domestic',
  sequence: 10,
  name: {
    en_US: 'Domestic - France and Monaco and Drom',
    fr_FR: 'Domestique - France et Monaco et Drom',
  },
  autoApply: true,
  vatRequired: false,
  countryXmlid: null,
  countryGroupXmlid: 'l10n_fr.fr_and_mc_and_drom',
  active: true,
};

/** The Martinique-specific position (csv line 6). */
export const MQ_DOMESTIC_FISCAL_POSITION: FiscalPositionTemplateRow = {
  xmlid: 'l10n_fr_account.fiscal_position_template_domestic_mq',
  sequence: 23,
  name: { en_US: 'Domestic - Martinique', fr_FR: 'Domestique - Martinique' },
  autoApply: true,
  vatRequired: false,
  countryXmlid: 'base.mq',
  countryGroupXmlid: null,
  active: false,
};

/** Both domestic positions, in sequence order (10, then 23). */
export function mqDomesticFiscalPositions(): readonly FiscalPositionTemplateRow[] {
  return [FR_MC_DROM_DOMESTIC_FISCAL_POSITION, MQ_DOMESTIC_FISCAL_POSITION];
}
