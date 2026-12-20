import { describe, expect, test } from 'bun:test';

import {
  PE_EDI_ISC_TYPE_FIELD,
  PE_EDI_TAX_CODE_FIELD,
  PE_EDI_TAX_FIELDS,
  PE_EDI_UNECE_CATEGORY_FIELD,
} from '@odoo/addon-l10n-pe';

// Ported from odoo-old/addons/l10n_pe/models/account_tax.py:8-41
// (Odoo 20 @ 67611077d3ee).

describe('PE EDI tax selections', () => {
  test('the SUNAT tax codes are the nine catálogo values', () => {
    expect(PE_EDI_TAX_CODE_FIELD.name).toBe('l10n_pe_edi_tax_code');
    expect(PE_EDI_TAX_CODE_FIELD.label).toBe('Code');
    expect(PE_EDI_TAX_CODE_FIELD.help).toBe('Peru: SUNAT tax code');
    expect(PE_EDI_TAX_CODE_FIELD.options).toEqual([
      { value: '1000', label: 'IGV - General Sales Tax' },
      { value: '1016', label: 'IVAP - Tax on Sale Paddy Rice' },
      { value: '2000', label: 'ISC - Selective Excise Tax' },
      { value: '7152', label: 'ICBPER - Plastic bag tax' },
      { value: '9995', label: 'EXP - Exportation' },
      { value: '9996', label: 'GRA - Free' },
      { value: '9997', label: 'EXO - Exonerated' },
      { value: '9998', label: 'INA - Unaffected' },
      { value: '9999', label: 'OTHERS - Other taxes' },
    ]);
  });

  test('the UNECE categories are the five 5305 values', () => {
    expect(PE_EDI_UNECE_CATEGORY_FIELD.options).toEqual([
      { value: 'E', label: 'Exempt from tax' },
      { value: 'G', label: 'Free export item, tax not charged' },
      { value: 'O', label: 'Services outside scope of tax' },
      { value: 'S', label: 'Standard rate' },
      { value: 'Z', label: 'Zero rated goods' },
    ]);
    expect(PE_EDI_UNECE_CATEGORY_FIELD.help).toContain('UN/ECE 5305');
  });

  test('the ISC types are the three calculation systems', () => {
    expect(PE_EDI_ISC_TYPE_FIELD.label).toBe('ISC Type');
    expect(PE_EDI_ISC_TYPE_FIELD.options).toEqual([
      { value: '01', label: 'System to value' },
      { value: '02', label: 'Application of the Fixed Amount' },
      { value: '03', label: 'Retail Price System' },
    ]);
  });

  test('the three fields keep the source declaration order', () => {
    expect(PE_EDI_TAX_FIELDS.map((field) => field.name)).toEqual([
      'l10n_pe_edi_tax_code',
      'l10n_pe_edi_unece_category',
      'l10n_pe_edi_isc_type',
    ]);
  });
});
