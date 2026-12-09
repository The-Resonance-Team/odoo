import { describe, expect, test } from 'bun:test';

import {
  VN_TAXES,
  VN_VAT_REDUCTION_WINDOWS,
  vnRateVersionsForTax,
  type VnVatReductionWindow,
} from '@odoo/addon-l10n-vn';
import { computeAll, type TaxInput } from '@odoo/pkg-tax';
import {
  TaxRateVersionError,
  selectTaxForDate,
  selectTaxRateVersion,
} from '@odoo/pkg-tax/rate-version';

/**
 * The 8% VAT windows are legal input, not Odoo data: Odoo 20 ships 8% and 10%
 * as separate tax records with no effective dates, so there is no Odoo
 * differential vector for a window. These tests pin the supplied table, then
 * hand-check selection and computation inside, at the boundaries, and outside.
 */
const sale8 = VN_TAXES.find((t) => t.xmlid === 'tax_sale_vat8')!;
const sale10 = VN_TAXES.find((t) => t.xmlid === 'tax_sale_vat10')!;

function versionsOf(tax: typeof sale8): {
  amount: number;
  amountType: 'percent';
  effectiveFrom: string | null;
  effectiveTo: string | null;
}[] {
  return vnRateVersionsForTax(tax).map((v) => ({
    amount: Number(v.amount),
    amountType: 'percent',
    effectiveFrom: v.effectiveFrom,
    effectiveTo: v.effectiveTo,
  }));
}

function selectDay(day: string): { effectiveFrom: string | null; effectiveTo: string | null } {
  return selectTaxRateVersion(versionsOf(sale8), day);
}

function taxInput(amount: number): TaxInput {
  return {
    id: 1,
    sequence: 1,
    amount,
    amountType: 'percent',
    includeBaseAmount: false,
    repartitionLines: [
      {
        id: 1,
        factorPercent: 100,
        repartitionType: 'base',
        documentType: 'invoice',
        accountId: null,
        tagIds: [],
        sequence: 1,
      },
      {
        id: 2,
        factorPercent: 100,
        repartitionType: 'tax',
        documentType: 'invoice',
        accountId: null,
        tagIds: [],
        sequence: 1,
      },
    ],
  };
}

function expectNoVersion(day: string): void {
  let caught: unknown;
  try {
    selectDay(day);
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(TaxRateVersionError);
  expect((caught as TaxRateVersionError).code).toBe('no_version_for_date');
}

describe('Vietnam 8% VAT reduction windows', () => {
  test('the table is exactly the confirmed legal input', () => {
    const rows = VN_VAT_REDUCTION_WINDOWS.map(
      (w: VnVatReductionWindow) =>
        [w.effectiveFrom, w.effectiveTo, w.decree, w.resolution] as const,
    );
    expect(rows).toEqual([
      ['2022-02-01', '2022-12-31', 'Nghị định 15/2022/NĐ-CP', 'Nghị quyết 43/2022/QH15'],
      ['2023-07-01', '2023-12-31', 'Nghị định 44/2023/NĐ-CP', 'Nghị quyết 101/2023/QH15'],
      ['2024-01-01', '2024-06-30', 'Nghị định 94/2023/NĐ-CP', 'Nghị quyết 110/2023/QH15'],
      ['2024-07-01', '2024-12-31', 'Nghị định 72/2024/NĐ-CP', null],
      ['2025-01-01', '2025-06-30', 'Nghị định 180/2024/NĐ-CP', 'Nghị quyết 174/2024/QH15'],
      ['2025-07-01', '2026-12-31', 'Nghị định 174/2025/NĐ-CP', 'Nghị quyết 204/2025/QH15'],
    ]);
  });

  test('first day, last day and a middle day of every window select the 8% version', () => {
    for (const window of VN_VAT_REDUCTION_WINDOWS) {
      const start = new Date(`${window.effectiveFrom}T00:00:00.000Z`).getTime();
      const end = new Date(`${window.effectiveTo}T00:00:00.000Z`).getTime();
      const middle = new Date((start + end) / 2).toISOString().slice(0, 10);
      for (const day of [window.effectiveFrom, middle, window.effectiveTo]) {
        const selected = selectDay(day);
        expect(selected.effectiveFrom).toBe(window.effectiveFrom);
        expect(selected.effectiveTo).toBe(window.effectiveTo);
      }
    }
  });

  test('boundary days: the day after each window is the next window or no version', () => {
    const expectedAfter: readonly (string | null)[] = [
      null, // 2023-01-01: gap
      '2024-01-01', // next window starts immediately
      '2024-07-01',
      '2025-01-01',
      '2025-07-01',
      null, // 2027-01-01: after the final window
    ];
    VN_VAT_REDUCTION_WINDOWS.forEach((window, index) => {
      const dayAfter = new Date(`${window.effectiveTo}T00:00:00.000Z`);
      dayAfter.setUTCDate(dayAfter.getUTCDate() + 1);
      const day = dayAfter.toISOString().slice(0, 10);
      const expected = expectedAfter[index]!;
      if (expected === null) {
        expectNoVersion(day);
      } else {
        expect(selectDay(day).effectiveFrom).toBe(expected);
      }
    });
  });

  test('outside every window selection fails closed', () => {
    for (const day of [
      '2022-01-31', // day before the first window
      '2023-01-01', // gap after the first window
      '2023-03-15', // middle of the gap
      '2023-06-30', // day before the second window
      '2027-01-01', // day after the last window
      '2030-06-15',
    ]) {
      expectNoVersion(day);
    }
  });

  test('the 10% tax keeps its all-time version and still applies outside the windows', () => {
    expect(versionsOf(sale10)).toEqual([
      { amount: 10, amountType: 'percent', effectiveFrom: null, effectiveTo: null },
    ]);
    const selected = selectTaxRateVersion(versionsOf(sale10), '2022-01-31');
    expect(selected.amount).toBe(10);
  });

  test('hand-checked computation inside every window: 100 + 8% = 108', () => {
    for (const window of VN_VAT_REDUCTION_WINDOWS) {
      const tax = selectTaxForDate(taxInput(8), versionsOf(sale8), window.effectiveFrom);
      const result = computeAll({
        priceUnit: 100,
        quantity: 1,
        taxes: [tax],
        roundingMethod: 'round_per_line',
      });
      expect(result.totalExcluded).toBe(100);
      expect(result.totalIncluded).toBe(108);
      expect(result.taxesData?.[0]?.baseAmount).toBe(100);
      expect(result.taxesData?.[0]?.taxAmount).toBe(8);
    }
  });

  test('hand-checked computation inside a window, price included: 108 = 100 + 8', () => {
    const tax = selectTaxForDate(taxInput(8), versionsOf(sale8), '2026-12-31');
    const result = computeAll({
      priceUnit: 108,
      quantity: 1,
      taxes: [tax],
      roundingMethod: 'round_per_line',
      documentTaxMode: 'tax_included',
    });
    expect(result.totalExcluded).toBe(100);
    expect(result.totalIncluded).toBe(108);
    expect(result.taxesData?.[0]?.taxAmount).toBe(8);
  });

  test('outside a window the 8% tax cannot compute and the 10% tax computes 10%', () => {
    expect(() => selectTaxForDate(taxInput(8), versionsOf(sale8), '2022-01-31')).toThrow(
      TaxRateVersionError,
    );
    const result = computeAll({
      priceUnit: 100,
      quantity: 1,
      taxes: [taxInput(10)],
      roundingMethod: 'round_per_line',
    });
    expect(result.totalIncluded).toBe(110);
    expect(result.taxesData?.[0]?.taxAmount).toBe(10);
  });
});
