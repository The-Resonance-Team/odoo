import { describe, expect, test } from 'bun:test';

import {
  VN_ACCOUNTS,
  VN_TAG_NAMES,
  VN_TAX_GROUPS,
  VN_TAXES,
  VN_VAT_REDUCTION_WINDOWS,
  VnLoadError,
  vnRateVersionsForTax,
  vnTaxAccountClosure,
} from '@odoo/addon-l10n-vn';

describe('VN bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 301 accounts, 7 groups, 31 taxes (23 percent + 8 group), 92 lines, 27 tags', () => {
    expect(VN_ACCOUNTS).toHaveLength(301);
    expect(VN_TAX_GROUPS).toHaveLength(7);
    expect(VN_TAXES).toHaveLength(31);
    expect(VN_TAXES.filter((t) => t.amountType === 'percent')).toHaveLength(23);
    expect(VN_TAXES.filter((t) => t.amountType === 'group')).toHaveLength(8);
    const lines = VN_TAXES.flatMap((t) => t.repartitionLines);
    expect(lines).toHaveLength(92);
    expect(VN_TAG_NAMES).toHaveLength(27);
    const distinct = new Set(lines.flatMap((l) => l.tagNames));
    expect([...distinct].sort()).toEqual([...VN_TAG_NAMES].sort());
  });

  test('8% and 10% stay separate tax records; only the 8% family carries the windows', () => {
    const sale8 = VN_TAXES.find((t) => t.xmlid === 'tax_sale_vat8');
    const sale10 = VN_TAXES.find((t) => t.xmlid === 'tax_sale_vat10');
    expect(sale8?.amount).toBe('8.0');
    expect(sale10?.amount).toBe('10.0');
    expect(sale8).not.toBe(sale10);
    const eightPercent = VN_TAXES.filter((t) => t.amount !== null && Number(t.amount) === 8);
    expect(eightPercent.map((t) => t.xmlid).sort()).toEqual([
      'tax_purchase_import_8',
      'tax_purchase_import_component_nondeductible_8',
      'tax_purchase_nondeductible8',
      'tax_purchase_vat8',
      'tax_sale_vat8',
    ]);
    for (const tax of VN_TAXES) {
      const versions = vnRateVersionsForTax(tax);
      if (eightPercent.includes(tax)) {
        expect(versions).toHaveLength(6);
        expect(versions.map((v) => [v.effectiveFrom, v.effectiveTo])).toEqual(
          VN_VAT_REDUCTION_WINDOWS.map((w) => [w.effectiveFrom, w.effectiveTo]),
        );
        expect(versions.every((v) => Number(v.amount) === 8 && v.amountType === 'percent')).toBe(
          true,
        );
      } else {
        expect(versions).toEqual([
          {
            amountType: tax.amountType,
            amount: tax.amount ?? '0',
            effectiveFrom: null,
            effectiveTo: null,
          },
        ]);
      }
    }
  });

  test('exactly the 5 deductible import group taxes have no tax group', () => {
    const noGroup = VN_TAXES.filter((t) => t.taxGroupXmlid === null)
      .map((t) => t.xmlid)
      .sort();
    expect(noGroup).toEqual([
      'tax_purchase_import_vat0',
      'tax_purchase_import_vat10',
      'tax_purchase_import_vat5',
      'tax_purchase_import_vat8',
      'tax_purchase_import_vat_exemption',
    ]);
  });

  test('group taxes carry no amount and no repartition lines', () => {
    for (const tax of VN_TAXES.filter((t) => t.amountType === 'group')) {
      expect(tax.amount).toBeNull();
      expect(tax.repartitionLines).toHaveLength(0);
      expect(tax.childrenTaxXmlids.length).toBeGreaterThan(0);
    }
  });
});

describe('vnTaxAccountClosure', () => {
  test('is exactly the 5-account tax-reference closure, parents first', () => {
    const closure = vnTaxAccountClosure();
    expect(closure.map((a) => a.xmlid)).toEqual([
      'chart133',
      'chart1331',
      'chart333',
      'chart3331',
      'chart33311',
    ]);
    const pos = new Map(closure.map((a, i) => [a.xmlid, i]));
    for (const row of closure) {
      if (row.parentXmlid) {
        expect(pos.get(row.parentXmlid)!).toBeLessThan(pos.get(row.xmlid)!);
      }
    }
  });

  test('every referenced repartition account is in the closure', () => {
    const inClosure = new Set(vnTaxAccountClosure().map((a) => a.xmlid));
    for (const tax of VN_TAXES) {
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(inClosure.has(line.accountXmlid)).toBe(true);
      }
    }
  });
});

describe('VnLoadError', () => {
  test('carries a stable code', () => {
    const err = new VnLoadError('unsupported_reload_state', 'unsupported_reload_state: x');
    expect(err.code).toBe('unsupported_reload_state');
    expect(err.message).toContain('unsupported_reload_state');
  });
});
