// Pure part of pos_stock's product info banner patch: the first warehouse is
// the summary, the rest are listed.

export interface ProductInfoBannerState {
  otherWarehouses: Array<Record<string, unknown>>;
  availableQuantity: number | undefined;
  freeQty: number | undefined;
  uom: string | undefined;
}

/** `updateState` on the product info banner: first warehouse is the summary. */
export function computeProductInfoBannerState(
  warehouses: ReadonlyArray<{
    available_quantity: number;
    free_qty: number;
    uom: string;
    [key: string]: unknown;
  }>,
): ProductInfoBannerState {
  const first = warehouses[0];
  return {
    otherWarehouses: warehouses.slice(1),
    availableQuantity: first?.available_quantity,
    freeQty: first?.free_qty,
    uom: first?.uom,
  };
}
