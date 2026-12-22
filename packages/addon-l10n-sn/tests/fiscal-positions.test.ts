import { describe, expect, test } from 'bun:test';

import {
  SN_FISCAL_POSITIONS,
  SN_SYSCEBNL_FISCAL_POSITIONS,
  SN_SYSCEBNL_TAXES,
  SN_TAXES,
  snMapTax,
  snTaxMap,
} from '@odoo/addon-l10n-sn';

describe('l10n_sn fiscal positions (pinned odoo-old 67611077d3ee)', () => {
  test('the company chart declares National then International', () => {
    expect(SN_FISCAL_POSITIONS).toEqual([
      {
        xmlid: 'fiscal_position_template_1',
        sequence: 1,
        name: { en_US: 'National' },
        autoApply: true,
        vatRequired: false,
        countryXmlid: 'base.sn',
        countryGroupXmlid: null,
      },
      {
        xmlid: 'fiscal_position_template_2',
        sequence: 3,
        name: { en_US: 'International' },
        autoApply: true,
        vatRequired: false,
        countryXmlid: null,
        countryGroupXmlid: null,
      },
    ]);
    expect(SN_SYSCEBNL_FISCAL_POSITIONS.map((position) => position.xmlid)).toEqual([
      'syscebnl_fiscal_position_template_1',
      'syscebnl_fiscal_position_template_2',
    ]);
  });

  test('the National position maps nothing and keeps its own taxes', () => {
    expect(snTaxMap('fiscal_position_template_1').size).toBe(0);
    expect(snMapTax('fiscal_position_template_1', ['tva_sale_18'])).toEqual(['tva_sale_18']);
    expect(snMapTax('fiscal_position_template_1', ['tva_export_0'])).toEqual([]);
  });

  test('the International position maps the taxed taxes to the 0% ones', () => {
    const taxMap = snTaxMap('fiscal_position_template_2');
    expect([...taxMap.keys()]).toEqual([
      'tva_sale_10',
      'tva_sale_18',
      'tva_purchase_18',
      'tva_purchase_10',
    ]);
    expect(taxMap.get('tva_sale_18')).toEqual(['tva_export_0']);
    expect(taxMap.get('tva_sale_10')).toEqual(['tva_export_0']);
    expect(taxMap.get('tva_purchase_18')).toEqual(['tva_import_0']);
    expect(taxMap.get('tva_purchase_10')).toEqual(['tva_import_0']);
    expect(snMapTax('fiscal_position_template_2', ['tva_sale_18'])).toEqual(['tva_export_0']);
    expect(snMapTax('fiscal_position_template_2', ['tva_export_0'])).toEqual(['tva_export_0']);
    expect(snMapTax('fiscal_position_template_2', ['tva_sale_18', 'tva_sale_10'])).toEqual([
      'tva_export_0',
    ]);
  });

  test('the association chart has the same mapping under its own prefix', () => {
    const taxMap = snTaxMap('syscebnl_fiscal_position_template_2', SN_SYSCEBNL_TAXES);
    expect(taxMap.get('syscebnl_tva_sale_18')).toEqual(['syscebnl_tva_export_0']);
    expect(taxMap.get('syscebnl_tva_purchase_10')).toEqual(['syscebnl_tva_import_0']);
    expect(snTaxMap('fiscal_position_template_2', SN_SYSCEBNL_TAXES).size).toBe(0);
    expect(SN_TAXES.every((tax) => tax.fiscalPositionXmlids.length === 1)).toBe(true);
  });
});
