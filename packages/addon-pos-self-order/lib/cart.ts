// Pure cart page decisions ported from cart_page.js and the product list quantity
// map. DOM dialogs, router, models and currency formatting stay with the caller.
// Sources: odoo-old/addons/pos_self_order/static/src/app/pages/cart_page/cart_page.js:
// 59-173,315-354,388-450,536-616,672-674;
// pages/product_list_page/product_list_page.js:62-74,113-127,188-196.

export interface CartLineLike {
  readonly uuid: string;
  readonly qty: number;
  readonly comboParentId?: string | number | null;
  readonly comboParentUuid?: string | null;
  readonly isTipLine?: boolean;
  readonly isServiceFeeLine?: boolean;
  readonly comboLineIds?: readonly string[];
  readonly productTmplId?: number;
  readonly changes?: { readonly qty?: number };
}

export function cartIsCheckout(input: {
  readonly fromLanding?: boolean | null;
  readonly payAfter: string;
}): boolean {
  return !input.fromLanding || input.payAfter === 'each';
}

export function cartPresetButtonPlan(input: {
  readonly hasPresets: boolean;
  readonly hasPreset: boolean;
  readonly presetName?: string;
  readonly unsentLineCount: number;
  readonly payAfter: string;
  readonly lineChangesCount: number;
}): { readonly label: string; readonly target: 'location' } | null {
  if (
    input.hasPresets &&
    input.hasPreset &&
    input.unsentLineCount > 0 &&
    !(input.payAfter === 'meal' && input.lineChangesCount > 0)
  ) {
    return { label: input.presetName ?? '', target: 'location' };
  }
  return null;
}

export function cartPayButtonPlan(input: {
  readonly payAfter: string;
  readonly isCheckout: boolean;
  readonly hasChanges: boolean;
  readonly hasPaymentMethod: boolean;
  readonly lineCount: number;
  readonly priceIncl: number;
  readonly unsentLineCount: number;
}): { readonly label: 'Order' | 'Pay'; readonly disabled?: boolean } | null {
  if (input.payAfter === 'meal') {
    if (input.isCheckout && input.hasChanges) {
      return { label: 'Order', disabled: input.lineCount === 0 };
    }
    if (input.hasPaymentMethod) return { label: 'Pay', disabled: input.hasChanges };
    return null;
  }
  if (input.hasPaymentMethod && input.priceIncl > 0) return { label: 'Pay' };
  if (input.unsentLineCount > 0) return { label: 'Order' };
  return null;
}

export function cartShowCancelButton(input: {
  readonly mode: string;
  readonly payAfter: string;
  readonly isSynced: boolean;
}): boolean {
  return input.mode === 'mobile' && input.payAfter === 'each' && input.isSynced;
}

export function cartOrderNote(
  generalCustomerNote: string | false | null | undefined,
  draftNote: string | false | null | undefined,
): string {
  return generalCustomerNote || draftNote || '';
}

export function cartVisibleLines<T extends CartLineLike>(input: {
  readonly isCheckout: boolean;
  readonly payAfter: string;
  readonly lines: readonly T[];
  readonly lineChanges: Readonly<Record<string, { readonly qty?: number }>>;
}): T[] {
  const unsent = input.lines.filter(
    (line) =>
      !line.isTipLine &&
      (!(line.uuid in input.lineChanges) || input.lineChanges[line.uuid]!.qty !== line.qty),
  );
  const source = input.isCheckout
    ? input.payAfter === 'each'
      ? input.lines
      : unsent
    : input.lines;
  const visible = source.filter(
    (line) =>
      !line.comboParentId &&
      !line.isTipLine &&
      (input.isCheckout || Boolean(input.lineChanges[line.uuid])),
  );
  const regular = visible.filter((line) => !line.isServiceFeeLine);
  const serviceFee = visible.filter((line) => line.isServiceFeeLine);
  return [...regular, ...serviceFee];
}

export function cartLineChangeQty(
  line: CartLineLike,
  lineChanges: Readonly<Record<string, { readonly qty?: number }>>,
): number {
  const lastChange = lineChanges[line.uuid];
  return !lastChange ? line.qty : line.qty - (lastChange.qty ?? line.qty);
}

export function cartLineDisplayQty(input: {
  readonly isCheckout: boolean;
  readonly line: CartLineLike;
  readonly lineChanges: Readonly<Record<string, { readonly qty?: number }>>;
}): number {
  if (input.isCheckout) {
    return cartLineChangeQty(input.line, input.lineChanges) || input.line.qty;
  }
  const change = input.lineChanges[input.line.uuid];
  return change ? (change.qty ?? input.line.qty) : input.line.qty;
}

export function cartCanChangeQuantity(
  line: CartLineLike,
  lineChanges: Readonly<Record<string, { readonly qty?: number }>>,
): boolean {
  const lastChange = lineChanges[line.uuid];
  return !lastChange ? true : (lastChange.qty ?? 0) < line.qty;
}

export function cartCanDeleteLine(
  line: CartLineLike,
  lineChanges: Readonly<Record<string, { readonly qty?: number }>>,
): boolean {
  const lastChange = lineChanges[line.uuid];
  return !lastChange ? true : lastChange.qty !== line.qty;
}

export const CART_TIP_PERCENTAGES = [15, 20, 25] as const;

/** `tipAmountForPercent` (cart_page.js:319-324). */
export function cartTipAmountForPercent(input: {
  readonly lines: readonly {
    readonly isTipLine?: boolean;
    readonly isDeliveryLine?: boolean;
    readonly isServiceFeeLine?: boolean;
    readonly totalIncluded: number;
  }[];
  readonly percentage: number;
  readonly round: (amount: number) => number;
}): number {
  const subtotal = input.lines
    .filter((line) => !line.isTipLine && !line.isDeliveryLine && !line.isServiceFeeLine)
    .reduce((sum, line) => sum + line.totalIncluded, 0);
  return input.round((subtotal * input.percentage) / 100);
}

/** `isCustomTip` (cart_page.js:334-341). */
export function cartIsCustomTip(input: {
  readonly isTipped: boolean;
  readonly tipAmount: number;
  readonly amountsForPercentages: readonly number[];
}): boolean {
  if (!input.isTipped) return false;
  return input.amountsForPercentages.every((amount) => amount !== input.tipAmount);
}

/** `showTipSection` (cart_page.js:343-354). */
export function cartShowTipSection(input: {
  readonly hasTipProduct: boolean;
  readonly hasPaymentMethod: boolean;
  readonly priceWithTax: number;
  readonly lineCount: number;
  readonly payAfter: string;
  readonly changesCount: number;
}): boolean {
  return Boolean(
    input.hasTipProduct &&
    input.hasPaymentMethod &&
    input.priceWithTax > 0 &&
    input.lineCount > 0 &&
    !(input.payAfter === 'meal' && input.changesCount > 0),
  );
}

/** `pay` orderingMode / isTableService / useTiming (cart_page.js:431-442). */
export function cartPayServiceContext(input: {
  readonly usePresets: boolean;
  readonly presetCount: number;
  readonly presetServiceAt?: string | null;
  readonly presetUseTiming?: boolean;
  readonly serviceMode: string;
}): {
  readonly orderingMode: string | undefined;
  readonly isTableService: boolean;
  readonly useTiming: boolean;
} {
  const orderingMode =
    input.usePresets && input.presetCount > 1
      ? (input.presetServiceAt ?? undefined)
      : input.serviceMode;
  return {
    orderingMode,
    isTableService: orderingMode === 'table' || orderingMode === 'dynamic_qr',
    useTiming: Boolean(input.usePresets && input.presetCount > 0 && input.presetUseTiming),
  };
}

/** `tableOptions` (cart_page.js:540-567). */
export function buildCartTableOptions(
  tables: readonly {
    readonly id: number;
    readonly tableNumber: string | number;
    readonly floorId: number;
    readonly floorName: string;
  }[],
): {
  readonly categories: Record<
    string,
    {
      readonly id: number;
      readonly name: string;
      readonly subCategories: {
        readonly table: {
          readonly id: string;
          readonly name: false;
          readonly options: { readonly id: number; readonly name: string | number }[];
        };
      };
    }
  >;
} {
  const categories: Record<
    string,
    {
      id: number;
      name: string;
      subCategories: {
        table: { id: string; name: false; options: { id: number; name: string | number }[] };
      };
    }
  > = {};
  for (const table of tables) {
    categories[String(table.floorId)] ??= {
      id: table.floorId,
      name: table.floorName,
      subCategories: {
        table: { id: `${table.floorId}odd`, name: false, options: [] },
      },
    };
    categories[String(table.floorId)]!.subCategories.table.options.push({
      id: table.id,
      name: table.tableNumber,
    });
  }
  return { categories };
}

/** `selectTableDependingOnMode` (cart_page.js:569-578). */
export function cartSelectTableEffect(input: {
  readonly payAfter: string;
  readonly tableId: number;
  readonly tableNumber: string | number;
  readonly translate?: (message: string, value?: string | number) => string;
}): { readonly floatingOrderName?: string; readonly selfOrderingTableId?: number } {
  if (input.payAfter === 'each') {
    const translate =
      input.translate ??
      ((message, value) => (value === undefined ? message : message.replace('%s', String(value))));
    return { floatingOrderName: translate('Self-Order T %s', input.tableNumber) };
  }
  return { selfOrderingTableId: input.tableId };
}

/** `getPrice` (cart_page.js:590-602). */
export function cartLineDisplayPrice(input: {
  readonly line: CartLineLike;
  readonly getLineDisplayQty: (line: CartLineLike) => number;
  readonly getDisplayPriceWithQty: (line: CartLineLike, qty: number) => number;
}): number {
  const childIds = input.line.comboLineIds ?? [];
  const qty = input.getLineDisplayQty(input.line);
  if (childIds.length === 0) return input.getDisplayPriceWithQty(input.line, qty);
  return childIds.reduce((sum, childId) => {
    const child = { uuid: childId, qty } as CartLineLike;
    return sum + input.getDisplayPriceWithQty(child, input.getLineDisplayQty(child));
  }, 0);
}
