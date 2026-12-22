import { describe, expect, test } from 'bun:test';

import {
  FR_MC_DROM_DOMESTIC_FISCAL_POSITION,
  GP_DOMESTIC_FISCAL_POSITION,
  gpDomesticFiscalPositions,
} from '@odoo/addon-l10n-gp';

describe('GP fiscal positions (l10n_fr_account account.fiscal.position-fr.csv)', () => {
  test('the France-Monaco-DROM group position applies to Guadeloupe and is active', () => {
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

  test('the Guadeloupe-specific position exists but is created inactive', () => {
    // csv line 5
    expect(GP_DOMESTIC_FISCAL_POSITION).toEqual({
      xmlid: 'l10n_fr_account.fiscal_position_template_domestic_gp',
      sequence: 22,
      name: { en_US: 'Domestic - Guadeloupe', fr_FR: 'Domestique - Guadeloupe' },
      autoApply: true,
      vatRequired: false,
      countryXmlid: 'base.gp',
      countryGroupXmlid: null,
      active: false,
    });
    expect(GP_DOMESTIC_FISCAL_POSITION.active).toBe(false);
  });

  test('both positions are returned in sequence order', () => {
    const rows = gpDomesticFiscalPositions();
    expect(rows.map((row) => row.sequence)).toEqual([10, 22]);
    expect(rows.map((row) => row.xmlid)).toEqual([
      'l10n_fr_account.fiscal_position_template_domestic',
      'l10n_fr_account.fiscal_position_template_domestic_gp',
    ]);
  });
});
