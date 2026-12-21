import { describe, expect, test } from 'bun:test';

import {
  FR_MC_DROM_DOMESTIC_FISCAL_POSITION,
  MQ_DOMESTIC_FISCAL_POSITION,
  mqDomesticFiscalPositions,
} from '@odoo/addon-l10n-mq';

describe('MQ fiscal positions (l10n_fr_account account.fiscal.position-fr.csv)', () => {
  test('the France-Monaco-DROM group position applies to Martinique and is active', () => {
    // csv line 2
    expect(FR_MC_DROM_DOMESTIC_FISCAL_POSITION).toEqual({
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
    });
  });

  test('the Martinique-specific position exists but is created inactive', () => {
    // csv line 6
    expect(MQ_DOMESTIC_FISCAL_POSITION).toEqual({
      xmlid: 'l10n_fr_account.fiscal_position_template_domestic_mq',
      sequence: 23,
      name: { en_US: 'Domestic - Martinique', fr_FR: 'Domestique - Martinique' },
      autoApply: true,
      vatRequired: false,
      countryXmlid: 'base.mq',
      countryGroupXmlid: null,
      active: false,
    });
    expect(MQ_DOMESTIC_FISCAL_POSITION.active).toBe(false);
  });

  test('both positions are returned in sequence order', () => {
    const rows = mqDomesticFiscalPositions();
    expect(rows.map((row) => row.sequence)).toEqual([10, 23]);
    expect(rows.map((row) => row.xmlid)).toEqual([
      'l10n_fr_account.fiscal_position_template_domestic',
      'l10n_fr_account.fiscal_position_template_domestic_mq',
    ]);
  });
});
