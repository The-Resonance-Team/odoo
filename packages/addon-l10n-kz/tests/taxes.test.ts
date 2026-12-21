import { describe, expect, test } from 'bun:test';

import {
  KZ_FISCAL_POSITIONS,
  KZ_TAXES,
  kzFiscalPositionTaxMap,
  kzTaxAccountXmlids,
  kzTaxesByTagName,
  kzTaxesForFiscalPosition,
} from '@odoo/addon-l10n-kz';

describe('KZ fiscal position tax decisions', () => {
  test('splits the 24 taxes 10 national / 7 EEU / 7 international', () => {
    const map = kzFiscalPositionTaxMap();
    expect(Object.keys(map)).toEqual(KZ_FISCAL_POSITIONS.map((position) => position.xmlid));
    expect(Object.values(map).map((xmlids) => xmlids.length)).toEqual([10, 7, 7]);
    expect(map['l10n_kz_fiscal_position_template_national']).toContain('l10n_kz_tax_vat_12_sale');
    expect(map['l10n_kz_fiscal_position_template_eeu']).toContain('l10n_kz_tax_vat_12_sale_eeu');
    expect(map['l10n_kz_fiscal_position_template_international']).toContain(
      'l10n_kz_tax_vat_12_purchase_import',
    );
  });

  test('every tax belongs to exactly one position and unknown ids match nothing', () => {
    const all = KZ_FISCAL_POSITIONS.flatMap((position) =>
      kzTaxesForFiscalPosition(position.xmlid).map((tax) => tax.xmlid),
    );
    expect(all.sort()).toEqual(KZ_TAXES.map((tax) => tax.xmlid).sort());
    expect(kzTaxesForFiscalPosition('nope')).toEqual([]);
  });

  test('keeps fiscal position order even for a position without taxes', () => {
    const map = kzFiscalPositionTaxMap(KZ_TAXES, [
      ...KZ_FISCAL_POSITIONS,
      { ...KZ_FISCAL_POSITIONS[0]!, xmlid: 'empty_position' },
    ]);
    expect(Object.keys(map)).toContain('empty_position');
    expect(map['empty_position']).toEqual([]);
  });
});

describe('KZ tax data projections', () => {
  test('taxes post only to the VAT output and input accounts', () => {
    expect(kzTaxAccountXmlids()).toEqual(['kz3130', 'kz1420']);
  });

  test('a tag maps back to the taxes carrying it', () => {
    expect(kzTaxesByTagName('On invoices tax').map((tax) => tax.xmlid)).toEqual([
      'l10n_kz_tax_vat_12_purchase',
      'l10n_kz_tax_vat_20_purchase',
    ]);
    expect(kzTaxesByTagName('Turnover exempt from VAT net').map((tax) => tax.xmlid)).toEqual([
      'l10n_kz_tax_vat_exempt_sale',
      'l10n_kz_tax_vat_exempt_sale_export',
      'l10n_kz_tax_vat_exempt_sale_eeu',
    ]);
    expect(kzTaxesByTagName('nope')).toEqual([]);
  });
});
