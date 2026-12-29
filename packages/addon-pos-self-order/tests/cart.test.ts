import { describe, expect, test } from 'bun:test';

import {
  buildCartTableOptions,
  cartCanChangeQuantity,
  cartCanDeleteLine,
  cartDisplayTaxes,
  cartIsCheckout,
  cartIsCustomTip,
  cartLineChangeQty,
  cartLineDisplayPrice,
  cartLineDisplayQty,
  cartOrderNote,
  cartPayButtonPlan,
  cartPayServiceContext,
  cartPresetButtonPlan,
  cartQuantityByProductTemplateId,
  cartSelectTableEffect,
  cartShowCancelButton,
  cartShowTipSection,
  cartTipAmountForPercent,
  cartVisibleLines,
  comboPreselectChoiceIndex,
} from '../pages';

describe('cart page decisions', () => {
  // Sources: cart_page.test.js and cart_page.js.
  test('checkout, preset, pay buttons and cancel visibility', () => {
    expect(cartIsCheckout({ fromLanding: true, payAfter: 'meal' })).toBe(false);
    expect(cartIsCheckout({ fromLanding: true, payAfter: 'each' })).toBe(true);
    expect(cartIsCheckout({ fromLanding: false, payAfter: 'meal' })).toBe(true);
    const preset = {
      hasPresets: true,
      hasPreset: true,
      presetName: 'Dine in',
      unsentLineCount: 1,
      payAfter: 'meal',
      lineChangesCount: 0,
    };
    expect(cartPresetButtonPlan(preset)).toEqual({ label: 'Dine in', target: 'location' });
    expect(cartPresetButtonPlan({ ...preset, lineChangesCount: 1 })).toBeNull();
    expect(cartPresetButtonPlan({ ...preset, unsentLineCount: 0 })).toBeNull();
    expect(
      cartPayButtonPlan({
        payAfter: 'meal',
        isCheckout: true,
        hasChanges: true,
        hasPaymentMethod: false,
        lineCount: 2,
        priceIncl: 10,
        unsentLineCount: 2,
      }),
    ).toEqual({ label: 'Order', disabled: false });
    expect(
      cartPayButtonPlan({
        payAfter: 'meal',
        isCheckout: false,
        hasChanges: false,
        hasPaymentMethod: true,
        lineCount: 2,
        priceIncl: 10,
        unsentLineCount: 0,
      }),
    ).toEqual({ label: 'Pay', disabled: false });
    expect(
      cartPayButtonPlan({
        payAfter: 'meal',
        isCheckout: false,
        hasChanges: true,
        hasPaymentMethod: true,
        lineCount: 2,
        priceIncl: 10,
        unsentLineCount: 2,
      }),
    ).toEqual({ label: 'Pay', disabled: true });
    expect(
      cartPayButtonPlan({
        payAfter: 'each',
        isCheckout: true,
        hasChanges: false,
        hasPaymentMethod: true,
        lineCount: 2,
        priceIncl: 10,
        unsentLineCount: 0,
      }),
    ).toEqual({ label: 'Pay' });
    expect(
      cartPayButtonPlan({
        payAfter: 'each',
        isCheckout: true,
        hasChanges: false,
        hasPaymentMethod: false,
        lineCount: 2,
        priceIncl: 10,
        unsentLineCount: 1,
      }),
    ).toEqual({ label: 'Order' });
    expect(
      cartPayButtonPlan({
        payAfter: 'each',
        isCheckout: true,
        hasChanges: false,
        hasPaymentMethod: false,
        lineCount: 0,
        priceIncl: 0,
        unsentLineCount: 0,
      }),
    ).toBeNull();
    expect(cartShowCancelButton({ mode: 'mobile', payAfter: 'each', isSynced: true })).toBe(true);
    expect(cartShowCancelButton({ mode: 'kiosk', payAfter: 'each', isSynced: true })).toBe(false);
    expect(cartOrderNote('', 'draft note')).toBe('draft note');
  });

  test('visible lines, quantities and change guards', () => {
    const lines = [
      { uuid: 'a', qty: 2, productTmplId: 1 },
      { uuid: 'b', qty: 1, comboParentId: 'a', productTmplId: 2 },
      { uuid: 'f', qty: 1, isServiceFeeLine: true, productTmplId: 3 },
      { uuid: 't', qty: 1, isTipLine: true, productTmplId: 4 },
    ];
    const lineChanges = { a: { qty: 1 } };
    expect(
      cartVisibleLines({ isCheckout: true, payAfter: 'each', lines, lineChanges }).map(
        (line) => line.uuid,
      ),
    ).toEqual(['a', 'f']);
    expect(
      cartVisibleLines({ isCheckout: true, payAfter: 'meal', lines, lineChanges }).map(
        (line) => line.uuid,
      ),
    ).toEqual(['a', 'f']);
    expect(
      cartVisibleLines({ isCheckout: false, payAfter: 'meal', lines, lineChanges }).map(
        (line) => line.uuid,
      ),
    ).toEqual(['a']);
    expect(cartLineChangeQty(lines[0]!, lineChanges)).toBe(1);
    expect(cartLineChangeQty(lines[0]!, {})).toBe(2);
    expect(cartLineDisplayQty({ isCheckout: true, line: lines[0]!, lineChanges })).toBe(1);
    expect(cartLineDisplayQty({ isCheckout: false, line: lines[0]!, lineChanges })).toBe(1);
    expect(cartLineDisplayQty({ isCheckout: false, line: lines[0]!, lineChanges: {} })).toBe(2);
    expect(cartCanChangeQuantity(lines[0]!, {})).toBe(true);
    expect(cartCanChangeQuantity(lines[0]!, { a: { qty: 2 } })).toBe(false);
    expect(cartCanDeleteLine(lines[0]!, { a: { qty: 2 } })).toBe(false);
    expect(cartCanDeleteLine(lines[0]!, { a: { qty: 1 } })).toBe(true);
    expect(cartQuantityByProductTemplateId(lines)).toEqual({ '1': 2, '3': 1, '4': 1 });
  });

  test('tips, service context, table options and line price', () => {
    const tipLines = [
      { totalIncluded: 100 },
      { isDeliveryLine: true, totalIncluded: 50 },
      { isServiceFeeLine: true, totalIncluded: 10 },
      { isTipLine: true, totalIncluded: 5 },
    ];
    expect(cartTipAmountForPercent({ lines: tipLines, percentage: 15, round: Math.round })).toBe(
      15,
    );
    expect(cartIsCustomTip({ isTipped: true, tipAmount: 7, amountsForPercentages: [15, 20] })).toBe(
      true,
    );
    expect(
      cartIsCustomTip({ isTipped: true, tipAmount: 15, amountsForPercentages: [15, 20] }),
    ).toBe(false);
    expect(cartIsCustomTip({ isTipped: false, tipAmount: 7, amountsForPercentages: [] })).toBe(
      false,
    );
    expect(
      cartShowTipSection({
        hasTipProduct: true,
        hasPaymentMethod: true,
        priceWithTax: 10,
        lineCount: 1,
        payAfter: 'meal',
        changesCount: 0,
      }),
    ).toBe(true);
    expect(
      cartShowTipSection({
        hasTipProduct: true,
        hasPaymentMethod: true,
        priceWithTax: 10,
        lineCount: 1,
        payAfter: 'meal',
        changesCount: 1,
      }),
    ).toBe(false);
    expect(
      cartPayServiceContext({
        usePresets: true,
        presetCount: 2,
        presetServiceAt: 'table',
        serviceMode: 'counter',
      }),
    ).toEqual({ orderingMode: 'table', isTableService: true, useTiming: false });
    const tableOptions = buildCartTableOptions([
      { id: 1, tableNumber: 1, floorId: 10, floorName: 'Main' },
      { id: 2, tableNumber: 2, floorId: 10, floorName: 'Main' },
    ]);
    expect(tableOptions.categories['10']!.subCategories.table).toEqual({
      id: '10odd',
      name: false,
      options: [
        { id: 1, name: 1 },
        { id: 2, name: 2 },
      ],
    });
    expect(cartSelectTableEffect({ payAfter: 'each', tableId: 1, tableNumber: 3 })).toEqual({
      floatingOrderName: 'Self-Order T 3',
    });
    expect(cartSelectTableEffect({ payAfter: 'meal', tableId: 1, tableNumber: 3 })).toEqual({
      selfOrderingTableId: 1,
    });
    expect(
      cartLineDisplayPrice({
        line: { uuid: 'p', qty: 1, comboLineIds: ['c1', 'c2'] },
        getLineDisplayQty: () => 1,
        getDisplayPriceWithQty: () => 25,
      }),
    ).toBe(50);
    expect(cartDisplayTaxes(true)).toBe(false);
    expect(comboPreselectChoiceIndex([{ id: 1 }, { id: 2 }], 2)).toBe(1);
  });
});
