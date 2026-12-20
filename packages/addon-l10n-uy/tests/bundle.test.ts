import { describe, expect, test } from 'bun:test';

import {
  UY_ACCOUNTS,
  UY_DEPRECIATION_MODELS,
  UY_DOCUMENT_TYPES,
  UY_FISCAL_POSITIONS,
  UY_TAG_NAMES,
  UY_TAXES,
  UY_TAX_GROUPS,
  uyTaxAccountClosure,
} from '@odoo/addon-l10n-uy';

describe('UY bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 167 accounts, 5 depreciation models, 2 positions, 4 groups, 12 taxes, 51 document types', () => {
    expect(UY_ACCOUNTS).toHaveLength(167);
    expect(UY_DEPRECIATION_MODELS).toHaveLength(5);
    expect(UY_FISCAL_POSITIONS).toHaveLength(2);
    expect(UY_TAX_GROUPS).toHaveLength(4);
    expect(UY_TAXES).toHaveLength(12);
    expect(UY_TAXES.reduce((n, tax) => n + tax.repartitionLines.length, 0)).toBe(48);
    expect(UY_DOCUMENT_TYPES).toHaveLength(51);
    expect(UY_TAG_NAMES).toHaveLength(18);
  });

  test('every tax is a percent VAT tax with an exact decimal amount', () => {
    for (const tax of UY_TAXES) {
      expect(tax.amountType).toBe('percent');
      expect(tax.taxCategory).toBe('vat');
    }
    expect(new Set(UY_TAXES.map((tax) => tax.amount))).toEqual(new Set(['22', '10', '0', '20']));
    expect(UY_TAXES.filter((tax) => tax.typeTaxUse === 'sale')).toHaveLength(6);
    expect(UY_TAXES.filter((tax) => tax.typeTaxUse === 'purchase')).toHaveLength(6);
  });

  test('the included-VAT taxes keep price_include_override', () => {
    const included = UY_TAXES.filter((tax) => tax.priceIncludeOverride === 'tax_included');
    expect(included.map((tax) => tax.xmlid)).toEqual(['vat7', 'vat8', 'vat9', 'vat10']);
  });

  test('export exempt taxes supersede the local taxes and use the export position', () => {
    const vat3 = UY_TAXES.find((tax) => tax.xmlid === 'vat3');
    const vat6 = UY_TAXES.find((tax) => tax.xmlid === 'vat6');
    expect(vat3?.originalTaxXmlids).toEqual(['vat2', 'vat1']);
    expect(vat6?.originalTaxXmlids).toEqual(['vat5', 'vat4']);
    expect(vat3?.fiscalPositionXmlids).toEqual(['account_fiscal_position_exportation']);
    expect(vat3?.taxGroupXmlid).toBe('tax_group_exenton');
  });

  test('each tax has the four invoice/refund repartition lines', () => {
    for (const tax of UY_TAXES) {
      expect(
        tax.repartitionLines.map((line) => `${line.repartitionType}/${line.documentType}`),
      ).toEqual(['base/invoice', 'tax/invoice', 'base/refund', 'tax/refund']);
    }
    const taxLines = UY_TAXES.flatMap((tax) =>
      tax.repartitionLines.filter((line) => line.repartitionType === 'tax'),
    );
    expect(taxLines.every((line) => line.accountXmlid !== null)).toBe(true);
  });

  test('tax groups and fiscal positions carry the UY country', () => {
    expect(UY_TAX_GROUPS.map((group) => group.xmlid)).toEqual([
      'tax_group_iva_10',
      'tax_group_iva_22',
      'tax_group_exenton',
      'tax_group_reduced_vat',
    ]);
    expect(UY_TAX_GROUPS.every((group) => group.countryCode === 'UY')).toBe(true);
    const local = UY_FISCAL_POSITIONS.find(
      (position) => position.xmlid === 'account_fiscal_position_local_uruguay',
    );
    const exportation = UY_FISCAL_POSITIONS.find(
      (position) => position.xmlid === 'account_fiscal_position_exportation',
    );
    expect(local).toMatchObject({ autoApply: true, sequence: 10, countryCode: 'UY' });
    expect(exportation).toMatchObject({ autoApply: true, sequence: 20, countryCode: null });
  });

  test('accounts keep code, type, reconcile, taxes and translations', () => {
    const debtors = UY_ACCOUNTS.find((account) => account.xmlid === 'uy_code_11300');
    expect(debtors).toMatchObject({
      code: '11300',
      accountType: 'asset_receivable',
      reconcile: true,
    });
    expect(debtors?.name).toEqual({ en_US: 'Sale Debtors', es: 'Deudores por Ventas' });
    const furniture = UY_ACCOUNTS.find((account) => account.xmlid === 'uy_code_12401');
    expect(furniture).toMatchObject({
      accountType: 'asset_fixed',
      reconcile: false,
      taxXmlids: ['vat4'],
      depreciationModelXmlid: 'asset_5_year_linear',
    });
    expect(furniture?.description?.en_US).toBe('Large expenses related to workplaces');
  });

  test('depreciation models are the five linear/no-depreciation models', () => {
    const fiveYear = UY_DEPRECIATION_MODELS.find((model) => model.xmlid === 'asset_5_year_linear');
    expect(fiveYear).toMatchObject({ method: 'linear', methodNumber: 5, methodPeriod: 12 });
    expect(UY_DEPRECIATION_MODELS.map((model) => model.method)).toEqual([
      'no_depreciation',
      'linear',
      'linear',
      'linear',
      'linear',
    ]);
  });

  test('document types keep code, prefix, internal type and translation', () => {
    const byXmlid = new Map(UY_DOCUMENT_TYPES.map((row) => [row.xmlid, row]));
    expect(byXmlid.get('dc_e_inv_exp')).toMatchObject({
      code: '121',
      docCodePrefix: 'e-FCE',
      internalType: 'invoice',
      countryCode: 'UY',
    });
    expect(byXmlid.get('dc_cn_e_inv_exp')).toMatchObject({
      code: '122',
      internalType: 'credit_note',
    });
    expect(byXmlid.get('dc_nota_de_crédito_de_e_factura_exportación_contingencia')).toMatchObject({
      code: '222',
      docCodePrefix: 'e-NCE-C',
      internalType: 'credit_note',
    });
    expect(byXmlid.get('dc_remito')).toMatchObject({ code: '0', internalType: null });
    expect(byXmlid.get('dc_inv')?.name).toEqual({ en_US: 'Invoice', es_419: 'Factura' });
    expect(UY_DOCUMENT_TYPES.filter((row) => row.code !== '0')).toHaveLength(42);
  });

  test('uyTaxAccountClosure is exactly the 8 accounts the taxes post to', () => {
    const closure = uyTaxAccountClosure();
    expect(closure.map((account) => account.xmlid).sort()).toEqual([
      'uy_code_11501',
      'uy_code_11502',
      'uy_code_11503',
      'uy_code_11504',
      'uy_code_21401',
      'uy_code_21402',
      'uy_code_21405',
      'uy_code_21406',
    ]);
    const inClosure = new Set(closure.map((account) => account.xmlid));
    for (const tax of UY_TAXES) {
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(inClosure.has(line.accountXmlid)).toBe(true);
      }
    }
  });
});
