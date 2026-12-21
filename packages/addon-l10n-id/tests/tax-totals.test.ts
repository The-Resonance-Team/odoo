import { describe, expect, test } from 'bun:test';
import type { TaxTotalsSummary, TaxTotalsTaxGroup } from '@odoo/pkg-tax';

import { adjustIdTaxTotals, ID_TAX_BASE_CHANGE_DATE } from '@odoo/addon-l10n-id';

function taxGroup(overrides: Partial<TaxTotalsTaxGroup> & { id: number }): TaxTotalsTaxGroup {
  return {
    groupName: `Group ${overrides.id}`,
    groupLabel: null,
    involvedTaxIds: [],
    taxAmountCurrency: 0,
    taxAmount: 0,
    baseAmountCurrency: 0,
    baseAmount: 0,
    displayBaseAmountCurrency: null,
    displayBaseAmount: null,
    ...overrides,
  };
}

function summary(groups: readonly TaxTotalsTaxGroup[], sameTaxBase = true): TaxTotalsSummary {
  return {
    currencyId: 1,
    currencyPd: 2,
    companyCurrencyId: 1,
    companyCurrencyPd: 2,
    hasTaxGroups: groups.length > 0,
    sameTaxBase,
    subtotals: [
      {
        name: 'Untaxed Amount',
        baseAmountCurrency: 1200,
        baseAmount: 1200,
        taxAmountCurrency: 0,
        taxAmount: 0,
        taxGroups: [...groups],
      },
    ],
    baseAmountCurrency: 1200,
    baseAmount: 1200,
    taxAmountCurrency: 0,
    taxAmount: 0,
    totalAmountCurrency: 1200,
    totalAmount: 1200,
  };
}

const nonLuxury = 7;
const vatCollector = 9;

describe('l10n_id _compute_tax_totals display adjustment', () => {
  test('the base switch date is 2025-01-01', () => {
    expect(ID_TAX_BASE_CHANGE_DATE).toBe('2025-01-01');
  });

  test('shows 11/12 of the non-luxury base from 2025-01-01 on', () => {
    const totals = summary([
      taxGroup({
        id: nonLuxury,
        groupName: 'Non-luxury Good Taxes',
        displayBaseAmount: 1200,
        displayBaseAmountCurrency: 2400,
      }),
    ]);
    const adjusted = adjustIdTaxTotals({
      taxTotals: totals,
      isSaleDocument: true,
      invoiceDate: '2025-01-01',
      nonLuxuryTaxGroupId: nonLuxury,
      vatCollectorTaxGroupId: vatCollector,
    });
    expect(adjusted.subtotals[0]?.taxGroups[0]).toMatchObject({
      displayBaseAmount: 1100,
      displayBaseAmountCurrency: 2200,
      groupName: 'Non-luxury Good Taxes (on DPP)',
    });
    expect(adjusted.sameTaxBase).toBe(false);
  });

  test('leaves the base alone before 2025-01-01', () => {
    const totals = summary([
      taxGroup({
        id: nonLuxury,
        groupName: 'Non-luxury Good Taxes',
        displayBaseAmount: 1200,
        displayBaseAmountCurrency: 1200,
      }),
    ]);
    const adjusted = adjustIdTaxTotals({
      taxTotals: totals,
      isSaleDocument: true,
      invoiceDate: '2024-12-31',
      nonLuxuryTaxGroupId: nonLuxury,
      vatCollectorTaxGroupId: vatCollector,
    });
    expect(adjusted.subtotals[0]?.taxGroups[0]).toMatchObject({
      displayBaseAmount: 1200,
      displayBaseAmountCurrency: 1200,
      groupName: 'Non-luxury Good Taxes',
    });
    expect(adjusted.sameTaxBase).toBe(true);
  });

  test('a Date invoice date is compared by its date part', () => {
    const totals = summary([
      taxGroup({ id: nonLuxury, displayBaseAmount: 120, displayBaseAmountCurrency: 120 }),
    ]);
    const adjusted = adjustIdTaxTotals({
      taxTotals: totals,
      isSaleDocument: true,
      invoiceDate: new Date('2025-01-01T23:59:59Z'),
      nonLuxuryTaxGroupId: nonLuxury,
      vatCollectorTaxGroupId: null,
    });
    expect(adjusted.subtotals[0]?.taxGroups[0]?.displayBaseAmount).toBe(110);
  });

  test('hides the VAT-collector base whatever the date', () => {
    const totals = summary([
      taxGroup({
        id: vatCollector,
        displayBaseAmount: 500,
        displayBaseAmountCurrency: 500,
      }),
    ]);
    const adjusted = adjustIdTaxTotals({
      taxTotals: totals,
      isSaleDocument: true,
      invoiceDate: '2020-01-01',
      nonLuxuryTaxGroupId: nonLuxury,
      vatCollectorTaxGroupId: vatCollector,
    });
    expect(adjusted.subtotals[0]?.taxGroups[0]).toMatchObject({
      displayBaseAmount: null,
      displayBaseAmountCurrency: null,
    });
    expect(adjusted.sameTaxBase).toBe(true);
  });

  test('adjusts both groups and clears sameTaxBase once', () => {
    const totals = summary([
      taxGroup({ id: nonLuxury, displayBaseAmount: 1200, displayBaseAmountCurrency: 1200 }),
      taxGroup({ id: vatCollector, displayBaseAmount: 600, displayBaseAmountCurrency: 600 }),
      taxGroup({ id: 42, displayBaseAmount: 99, displayBaseAmountCurrency: 99 }),
    ]);
    const adjusted = adjustIdTaxTotals({
      taxTotals: totals,
      isSaleDocument: true,
      invoiceDate: '2025-06-01',
      nonLuxuryTaxGroupId: nonLuxury,
      vatCollectorTaxGroupId: vatCollector,
    });
    expect(adjusted.subtotals[0]?.taxGroups.map((group) => group.displayBaseAmount)).toEqual([
      1100,
      null,
      99,
    ]);
    expect(adjusted.sameTaxBase).toBe(false);
  });

  test('does nothing for a non-sale document', () => {
    const totals = summary([
      taxGroup({
        id: vatCollector,
        displayBaseAmount: 500,
        displayBaseAmountCurrency: 500,
      }),
      taxGroup({ id: nonLuxury, displayBaseAmount: 1200, displayBaseAmountCurrency: 1200 }),
    ]);
    const adjusted = adjustIdTaxTotals({
      taxTotals: totals,
      isSaleDocument: false,
      invoiceDate: '2025-06-01',
      nonLuxuryTaxGroupId: nonLuxury,
      vatCollectorTaxGroupId: vatCollector,
    });
    expect(adjusted.subtotals[0]?.taxGroups.map((group) => group.displayBaseAmount)).toEqual([
      500, 1200,
    ]);
    expect(adjusted.sameTaxBase).toBe(true);
  });

  test('missing groups (unresolved xmlid) leave everything alone', () => {
    const totals = summary([
      taxGroup({ id: nonLuxury, displayBaseAmount: 1200, displayBaseAmountCurrency: 1200 }),
    ]);
    const adjusted = adjustIdTaxTotals({
      taxTotals: totals,
      isSaleDocument: true,
      invoiceDate: '2025-06-01',
      nonLuxuryTaxGroupId: null,
      vatCollectorTaxGroupId: null,
    });
    expect(adjusted.subtotals[0]?.taxGroups[0]).toMatchObject({
      displayBaseAmount: 1200,
      groupName: 'Group 7',
    });
    expect(adjusted.sameTaxBase).toBe(true);
  });

  test('does not mutate the input summary', () => {
    const group = taxGroup({
      id: nonLuxury,
      groupName: 'Non-luxury Good Taxes',
      displayBaseAmount: 1200,
      displayBaseAmountCurrency: 1200,
    });
    const totals = summary([group]);
    adjustIdTaxTotals({
      taxTotals: totals,
      isSaleDocument: true,
      invoiceDate: '2025-06-01',
      nonLuxuryTaxGroupId: nonLuxury,
      vatCollectorTaxGroupId: vatCollector,
    });
    expect(group.displayBaseAmount).toBe(1200);
    expect(group.groupName).toBe('Non-luxury Good Taxes');
    expect(totals.sameTaxBase).toBe(true);
  });
});
