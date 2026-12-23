import { describe, expect, test } from 'bun:test';

import {
  FR_ACCOUNT_TAGS,
  FR_COMP_ACCOUNT_DEFAULTS,
  FR_FISCAL_POSITIONS,
  FR_TAX_GROUPS,
  type FrTemplateValue,
} from '@odoo/addon-l10n-fr-account';

/** odoo-old/addons/l10n_fr_account/data/template/*.csv and account_chart_template_data.xml. */
const account = (xmlid: string): FrTemplateValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});

describe('French chart data rows', () => {
  test('the 6 VAT groups carry their English and French labels', () => {
    expect(FR_TAX_GROUPS.map((row) => row.xmlid)).toEqual([
      'tax_group_tva_0',
      'tax_group_tva_20',
      'tax_group_tva_85',
      'tax_group_tva_55',
      'tax_group_tva_10',
      'tax_group_tva_21',
    ]);
    expect(FR_TAX_GROUPS.map((row) => row.name.en_US)).toEqual([
      'VAT 0%',
      'VAT 20%',
      'VAT 8.5%',
      'VAT 5.5%',
      'VAT 10%',
      'VAT 2.1%',
    ]);
    expect(FR_TAX_GROUPS.map((row) => row.name.fr_FR)).toEqual([
      'TVA 0%',
      'TVA 20%',
      'TVA 8,5%',
      'TVA 5,5%',
      'TVA 10%',
      'TVA 2,1%',
    ]);
    for (const row of FR_TAX_GROUPS) expect(row.countryXmlid).toBe('base.fr');
  });

  test('the 10 fiscal positions keep file order and their references', () => {
    expect(FR_FISCAL_POSITIONS).toHaveLength(10);
    expect(FR_FISCAL_POSITIONS.map((row) => row.xmlid)).toEqual([
      'fiscal_position_template_domestic',
      'fiscal_position_template_domestic_mc',
      'fiscal_position_template_domestic_gf',
      'fiscal_position_template_domestic_gp',
      'fiscal_position_template_domestic_mq',
      'fiscal_position_template_domestic_re',
      'fiscal_position_template_domestic_yt',
      'fiscal_position_template_intraeub2c',
      'fiscal_position_template_intraeub2b',
      'fiscal_position_template_import_export',
    ]);
    expect(FR_FISCAL_POSITIONS[0]).toMatchObject({
      sequence: 10,
      countryXmlid: null,
      countryGroupXmlid: 'l10n_fr.fr_and_mc_and_drom',
      autoApply: true,
      active: true,
    });
    expect(FR_FISCAL_POSITIONS[1]).toMatchObject({
      sequence: 20,
      countryXmlid: 'base.mc',
      active: false,
    });
    expect(FR_FISCAL_POSITIONS[7]).toMatchObject({
      sequence: 40,
      countryGroupXmlid: 'l10n_fr_account.europe_vat_without_mc',
      vatRequired: false,
    });
    expect(FR_FISCAL_POSITIONS[8]).toMatchObject({ sequence: 30, vatRequired: true });
    expect(FR_FISCAL_POSITIONS[9]).toMatchObject({
      sequence: 50,
      countryXmlid: null,
      countryGroupXmlid: null,
      active: true,
    });
  });

  test('the 2 account tags are account-applicable', () => {
    expect(FR_ACCOUNT_TAGS).toEqual([
      {
        xmlid: 'account_fr_tag_salaires',
        name: { en_US: 'Salaries', fr_FR: 'Salaires' },
        applicability: 'accounts',
      },
      {
        xmlid: 'account_fr_tag_charges_sociales',
        name: { en_US: 'Social charges', fr_FR: 'Charges sociales' },
        applicability: 'accounts',
      },
    ]);
  });

  test('the fr_comp asset defaults cover 25 accounts with depreciation and expense', () => {
    expect(Object.keys(FR_COMP_ACCOUNT_DEFAULTS)).toHaveLength(25);
    expect(FR_COMP_ACCOUNT_DEFAULTS.pcg_2011).toEqual({
      asset_depreciation_account_id: account('pcg_2801'),
      asset_expense_account_id: account('pcg_68111'),
    });
    expect(FR_COMP_ACCOUNT_DEFAULTS.pcg_205).toEqual({
      asset_depreciation_account_id: account('pcg_2805'),
      asset_expense_account_id: account('pcg_68111'),
    });
    expect(FR_COMP_ACCOUNT_DEFAULTS.pcg_2186).toEqual({
      asset_depreciation_account_id: account('pcg_2818'),
      asset_expense_account_id: account('pcg_68112'),
    });
  });
});
