import { describe, expect, test } from 'bun:test';

import {
  PA_ACCOUNTS,
  PA_DEPRECIATION_MODELS,
  PA_DOCUMENT_TYPES,
  PA_FISCAL_POSITIONS,
  PA_TAXES,
  PA_TAX_GROUPS,
  paTaxesForFiscalPosition,
} from '@odoo/addon-l10n-pa';

// Source: odoo-old/addons/l10n_pa at 67611077d3ee (data/template/*.csv and
// data/l10n_latam.document.type.csv).

describe('PA chart data fidelity', () => {
  test('counts: 147 accounts, 8 groups, 15 taxes, 3 positions, 9 document types, 4 depreciation models', () => {
    expect(PA_ACCOUNTS).toHaveLength(147);
    expect(PA_TAX_GROUPS).toHaveLength(8);
    expect(PA_TAXES).toHaveLength(15);
    expect(PA_FISCAL_POSITIONS).toHaveLength(3);
    expect(PA_DOCUMENT_TYPES).toHaveLength(9);
    expect(PA_DEPRECIATION_MODELS).toHaveLength(4);
    expect(PA_TAXES.reduce((n, tax) => n + tax.repartitionLines.length, 0)).toBe(60);
  });

  test('account xmlids and codes are unique, and codes are 9-digit dotted', () => {
    // account.account-pa.csv:2-148.
    expect(new Set(PA_ACCOUNTS.map((account) => account.xmlid)).size).toBe(PA_ACCOUNTS.length);
    expect(new Set(PA_ACCOUNTS.map((account) => account.code)).size).toBe(PA_ACCOUNTS.length);
    for (const account of PA_ACCOUNTS) {
      expect(account.code).toMatch(/^\d\.\d\.\d{2}\.\d{2}$/);
    }
  });

  test('tax groups carry the Panama country and unique xmlids', () => {
    // account.tax.group-pa.csv:2-9.
    expect(new Set(PA_TAX_GROUPS.map((group) => group.xmlid)).size).toBe(PA_TAX_GROUPS.length);
    expect(PA_TAX_GROUPS.every((group) => group.countryCode === 'PA')).toBe(true);
  });

  test('each tax has the four repartition lines in CSV order', () => {
    // account.tax-pa.csv: the base/invoice, tax/invoice, base/refund and
    // tax/refund continuation rows after every tax.
    for (const tax of PA_TAXES) {
      expect(
        tax.repartitionLines.map((line) => `${line.repartitionType}/${line.documentType}`),
      ).toEqual(['base/invoice', 'tax/invoice', 'base/refund', 'tax/refund']);
      const taxLines = tax.repartitionLines.filter((line) => line.repartitionType === 'tax');
      expect(new Set(taxLines.map((line) => line.accountXmlid)).size).toBe(1);
      expect(
        tax.repartitionLines
          .filter((line) => line.repartitionType === 'base')
          .every((line) => line.accountXmlid === null),
      ).toBe(true);
    }
  });

  test('tax references resolve inside the bundle', () => {
    const groupXmlids = new Set(PA_TAX_GROUPS.map((group) => group.xmlid));
    const taxXmlids = new Set(PA_TAXES.map((tax) => tax.xmlid));
    const positionXmlids = new Set(PA_FISCAL_POSITIONS.map((position) => position.xmlid));
    const accountXmlids = new Set(PA_ACCOUNTS.map((account) => account.xmlid));
    for (const tax of PA_TAXES) {
      expect(groupXmlids.has(tax.taxGroupXmlid)).toBe(true);
      for (const xmlid of tax.fiscalPositionXmlids) expect(positionXmlids.has(xmlid)).toBe(true);
      for (const xmlid of tax.originalTaxXmlids) expect(taxXmlids.has(xmlid)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid !== null) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('fiscal positions keep the CSV sequence and auto-apply flags', () => {
    // account.fiscal.position-pa.csv:2-4.
    expect(
      PA_FISCAL_POSITIONS.map((position) => [
        position.xmlid,
        position.countryCode,
        position.autoApply,
        position.sequence,
      ]),
    ).toEqual([
      ['fp_local', 'PA', true, 10],
      ['fp_foreign', null, true, 20],
      ['fp_zona_franca', null, false, 30],
    ]);
  });

  test('document types keep the DGI codes and the two inactive rows', () => {
    // l10n_latam.document.type.csv:2-10.
    expect(PA_DOCUMENT_TYPES.map((type) => type.code)).toEqual([
      '01',
      '02',
      '03',
      '04',
      '05',
      '06',
      '07',
      '08',
      '09',
    ]);
    expect(PA_DOCUMENT_TYPES.filter((type) => !type.active).map((type) => type.xmlid)).toEqual([
      'document_type_08',
      'document_type_09',
    ]);
    expect(PA_DOCUMENT_TYPES.every((type) => type.countryCode === 'PA')).toBe(true);
  });

  test('depreciation models are the four linear yearly models', () => {
    // account.depreciation.model-pa.csv:2-5.
    expect(
      PA_DEPRECIATION_MODELS.map((model) => [model.method, model.methodNumber, model.methodPeriod]),
    ).toEqual([
      ['linear', 3, 12],
      ['linear', 5, 12],
      ['linear', 10, 12],
      ['linear', 30, 12],
    ]);
  });
});

describe('PA taxes', () => {
  test('six sale taxes and nine purchase taxes', () => {
    expect(PA_TAXES.filter((tax) => tax.typeTaxUse === 'sale')).toHaveLength(6);
    expect(PA_TAXES.filter((tax) => tax.typeTaxUse === 'purchase')).toHaveLength(9);
  });

  test('percent, fixed, zero and inactive rows keep their CSV values', () => {
    const byXmlid = new Map(PA_TAXES.map((tax) => [tax.xmlid, tax]));
    expect(byXmlid.get('itbms_7_sale')?.amount).toBe('7');
    expect(byXmlid.get('itbms_7_sale')?.amountType).toBe('percent');
    expect(byXmlid.get('oti_portabilidad_purchase')?.amount).toBe('0.02');
    expect(byXmlid.get('oti_portabilidad_purchase')?.amountType).toBe('fixed');
    expect(byXmlid.get('itbms_exempt_sale')?.amount).toBe('0');
    expect(byXmlid.get('isc_purchase')?.active).toBe(false);
    expect(PA_TAXES.filter((tax) => !tax.active).map((tax) => tax.xmlid)).toEqual(['isc_purchase']);
  });

  test('fiscal-position mappings are the CSV fiscal_position_ids', () => {
    expect(paTaxesForFiscalPosition('fp_foreign').map((tax) => tax.xmlid)).toEqual([
      'itbms_exempt_purchase',
      'itbms_0_export_sale',
    ]);
    expect(paTaxesForFiscalPosition('fp_zona_franca').map((tax) => tax.xmlid)).toEqual([
      'itbms_exempt_sale',
      'itbms_exempt_purchase',
    ]);
    expect(paTaxesForFiscalPosition('fp_local')).toEqual([]);
  });

  test('exempt and export taxes replace the three ITBMS rates', () => {
    const byXmlid = new Map(PA_TAXES.map((tax) => [tax.xmlid, tax]));
    expect(byXmlid.get('itbms_exempt_sale')?.originalTaxXmlids).toEqual([
      'itbms_7_sale',
      'itbms_10_sale',
      'itbms_15_sale',
    ]);
    expect(byXmlid.get('itbms_0_export_sale')?.originalTaxXmlids).toEqual([
      'itbms_7_sale',
      'itbms_10_sale',
      'itbms_15_sale',
    ]);
  });
});
