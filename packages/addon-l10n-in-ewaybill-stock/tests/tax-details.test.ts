import { describe, expect, test } from 'bun:test';

import {
  ewaybillLineDetails,
  prepareStockTaxDetailsJsonPayload,
  taxDetailsByStockMove,
  taxDetailsForStock,
  type GstTagIds,
  type StockMoveWithTaxDetails,
} from '@odoo/addon-l10n-in-ewaybill-stock';
import type { TaxInput } from '@odoo/pkg-tax';

const GST_TAGS: GstTagIds = { igst: 101, sgst: 102, cgst: 103, cess: 104 };

function tax(
  id: number,
  amount: number,
  tags: readonly number[],
  amountType: TaxInput['amountType'] = 'percent',
  priceIncluded = false,
): TaxInput {
  return {
    id,
    sequence: id,
    amount,
    amountType,
    includeBaseAmount: false,
    ...(priceIncluded ? { priceIncludeOverride: 'tax_included' as const } : {}),
    repartitionLines: [
      { id: id * 10, factorPercent: 100, repartitionType: 'base', documentType: 'invoice' },
      {
        id: id * 10 + 1,
        factorPercent: 100,
        repartitionType: 'tax',
        documentType: 'invoice',
        tagIds: tags,
      },
    ],
  };
}

function detailsFor(taxes: readonly TaxInput[], priceUnit = 500, quantity = 5) {
  return taxDetailsByStockMove({
    priceUnit,
    quantity,
    taxes,
    roundingMethod: 'round_per_line',
    gstTagIds: GST_TAGS,
  });
}

const MOVE = {
  id: 1,
  productName: 'product_a',
  productHsnCode: '111111',
  descriptionPicking: 'product_a',
  quantity: 5,
  uomCode: 'UNT-Unit',
};

/** The stock vector of Odoo's test_ewaybill_stock: 5 units at 500 with 5% IGST. */
function odooIgst5Move(): StockMoveWithTaxDetails {
  return { move: MOVE, details: detailsFor([tax(1, 5, [GST_TAGS.igst])]) };
}

describe('taxDetailsByStockMove', () => {
  test('5% IGST on 5 x 500', () => {
    const details = detailsFor([tax(1, 5, [GST_TAGS.igst])]);
    expect(details.totalExcluded).toBe(2500);
    expect(details.totalIncluded).toBe(2625);
    expect(details.taxes).toHaveLength(1);
    expect(details.taxes[0]).toMatchObject({ taxId: 1, taxName: 'igst', rate: 5, amount: 125 });
  });

  test('price-included 18% IGST on 5 x 300', () => {
    const details = detailsFor([tax(2, 18, [GST_TAGS.igst], 'percent', true)], 300);
    expect(details.totalExcluded).toBe(1271.19);
    expect(details.totalIncluded).toBe(1500);
    expect(details.taxes[0]).toMatchObject({ taxName: 'igst', rate: 18, amount: 228.81 });
  });

  test('the GST name follows the tag: cgst and sgst', () => {
    const details = detailsFor([tax(3, 2.5, [GST_TAGS.cgst]), tax(4, 2.5, [GST_TAGS.sgst])]);
    expect(details.taxes.map((entry) => entry.taxName)).toEqual(['cgst', 'sgst']);
  });

  test('a cess tag splits percent from non-percent taxes', () => {
    expect(detailsFor([tax(5, 12, [GST_TAGS.cess])]).taxes[0]?.taxName).toBe('cess');
    expect(detailsFor([tax(6, 10, [GST_TAGS.cess], 'fixed')]).taxes[0]?.taxName).toBe(
      'cess_non_advol',
    );
  });

  test('a tax with no GST or cess tag is other', () => {
    expect(detailsFor([tax(7, 5, [])]).taxes[0]?.taxName).toBe('other');
  });
});

describe('ewaybillLineDetails', () => {
  test('the Odoo test item for product_a', () => {
    expect(ewaybillLineDetails(MOVE, odooIgst5Move().details)).toEqual({
      productName: 'product_a',
      hsnCode: '111111',
      productDesc: 'product_a',
      quantity: 5,
      qtyUnit: 'UNT',
      taxableAmount: 2500,
      igstRate: 5,
    });
  });

  test('the UoM code before the dash, or OTH without one', () => {
    expect(ewaybillLineDetails({ ...MOVE, uomCode: 'UNT' }, detailsFor([])).qtyUnit).toBe('UNT');
    expect(ewaybillLineDetails({ ...MOVE, uomCode: null }, detailsFor([])).qtyUnit).toBe('OTH');
    expect(ewaybillLineDetails({ ...MOVE, uomCode: '' }, detailsFor([])).qtyUnit).toBe('OTH');
  });

  test('an absent description is an empty string', () => {
    expect(
      ewaybillLineDetails({ ...MOVE, descriptionPicking: null }, detailsFor([])).productDesc,
    ).toBe('');
  });

  test('product and description are cut at 100 code points', () => {
    const emoji = '\u{1f680}';
    const longName = emoji.repeat(101);
    const details = ewaybillLineDetails(
      { ...MOVE, productName: longName, descriptionPicking: longName },
      detailsFor([]),
    );
    expect([...details.productName]).toHaveLength(100);
    expect([...details.productDesc]).toHaveLength(100);
  });

  test('with no GST rate all three rate keys are 0', () => {
    expect(ewaybillLineDetails(MOVE, detailsFor([tax(7, 5, [])]))).toMatchObject({
      igstRate: 0,
      cgstRate: 0,
      sgstRate: 0,
    });
  });

  test('cess rates and non-ad-valorem amounts are kept', () => {
    expect(ewaybillLineDetails(MOVE, detailsFor([tax(5, 12, [GST_TAGS.cess])])).cessRate).toBe(12);
    expect(
      ewaybillLineDetails(MOVE, detailsFor([tax(6, 10, [GST_TAGS.cess], 'fixed')])).cessNonadvol,
    ).toBe(50);
  });
});

describe('taxDetailsForStock', () => {
  test('per-move details are keyed by move id and totals are aggregated by tax name', () => {
    const first = odooIgst5Move();
    const secondDetails = detailsFor([tax(3, 2.5, [GST_TAGS.cgst]), tax(4, 2.5, [GST_TAGS.sgst])]);
    const second = { move: { ...MOVE, id: 2 }, details: secondDetails };
    const totals = taxDetailsForStock([first, second]);
    expect([...totals.lineTaxDetails.keys()]).toEqual([1, 2]);
    expect(totals.lineTaxDetails.get(2)).toBe(secondDetails);
    expect(totals.taxDetails.total_excluded).toBe(5000);
    expect(totals.taxDetails.igst_amount).toBe(125);
    expect(totals.taxDetails.cgst_amount).toBe(62.5);
    expect(totals.taxDetails.sgst_amount).toBe(62.5);
    expect(totals.taxDetails.cgst_rate).toBe(2.5);
  });
});

describe('prepareStockTaxDetailsJsonPayload', () => {
  test("Odoo's test_ewaybill_stock expected tax payload", () => {
    expect(prepareStockTaxDetailsJsonPayload([odooIgst5Move()])).toEqual({
      itemList: [
        {
          productName: 'product_a',
          hsnCode: '111111',
          productDesc: 'product_a',
          quantity: 5,
          qtyUnit: 'UNT',
          taxableAmount: 2500,
          igstRate: 5,
        },
      ],
      totalValue: 2500,
      cgstValue: 0,
      sgstValue: 0,
      igstValue: 125,
      cessValue: 0,
      cessNonAdvolValue: 0,
      otherValue: 0,
      totInvValue: 2625,
    });
  });

  test("Odoo's price-included vector", () => {
    const payload = prepareStockTaxDetailsJsonPayload([
      {
        move: MOVE,
        details: detailsFor([tax(2, 18, [GST_TAGS.igst], 'percent', true)], 300),
      },
    ]);
    expect(payload).toMatchObject({
      totalValue: 1271.19,
      igstValue: 228.81,
      totInvValue: 1500,
    });
  });

  test('a cess tax reaches cessValue and the line, but not cessNonAdvolValue', () => {
    const payload = prepareStockTaxDetailsJsonPayload([
      { move: MOVE, details: detailsFor([tax(5, 12, [GST_TAGS.cess])]) },
    ]);
    expect(payload.cessValue).toBe(300);
    expect(payload.itemList[0]?.cessRate).toBe(12);
    // Odoo reads cess_non_advol_amount from the outer details dict (:276-278).
    expect(payload.cessNonAdvolValue).toBe(0);
  });

  test('a non-ad-valorem cess reaches the line, but not cessNonAdvolValue', () => {
    const payload = prepareStockTaxDetailsJsonPayload([
      { move: MOVE, details: detailsFor([tax(6, 10, [GST_TAGS.cess], 'fixed')]) },
    ]);
    expect(payload.itemList[0]?.cessNonadvol).toBe(50);
    expect(payload.cessNonAdvolValue).toBe(0);
  });

  test('other taxes are dropped from otherValue', () => {
    const payload = prepareStockTaxDetailsJsonPayload([
      { move: MOVE, details: detailsFor([tax(7, 5, [])]) },
    ]);
    expect(payload.otherValue).toBe(0);
  });
});
