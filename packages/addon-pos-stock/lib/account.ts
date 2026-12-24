// Pure parts of pos_stock's `account.move` and `account.move.line`
// extensions: stock lot lookup, invoiced lot values, COGS price selection and
// the name-compute line filter.

/** `_get_stock_lot_from_pos_lot` search domain: company (or no company), product, name. */
export function buildStockLotDomain(input: {
  companyId: number;
  productId: number;
  lotName: string;
}): Array<string | [string, string, string | number | false]> {
  return [
    '|',
    ['company_id', '=', false],
    ['company_id', '=', input.companyId],
    ['product_id', '=', input.productId],
    ['name', '=', input.lotName],
  ];
}

export interface InvoicedLotValues {
  product_name: string;
  quantity: number;
  uom_name: string;
  lot_name: string | null;
  pos_lot_id: number;
  lot_id: number | false;
  [key: string]: unknown;
}

/**
 * `_get_invoiced_lot_values`: one value per pack lot; a lot-tracked product
 * takes the line quantity, a serial one unit, plus the extra values of the
 * matching stock lot when it exists.
 */
export function buildInvoicedLotValues(input: {
  line: { qty: number; productUomName: string };
  lot: { id: number; productName: string; productTracking: string; lotName: string | null };
  stockLot: { id: number } | null;
  extraValues: Record<string, unknown>;
}): InvoicedLotValues {
  return {
    product_name: input.lot.productName,
    quantity: input.lot.productTracking === 'lot' ? input.line.qty : 1.0,
    uom_name: input.line.productUomName,
    lot_name: input.lot.lotName,
    pos_lot_id: input.lot.id,
    lot_id: input.stockLot ? input.stockLot.id : false,
    ...(input.stockLot ? input.extraValues : {}),
  };
}

/**
 * `_get_cogs_value`: a line without product keeps its price unit; a line
 * linked to a PoS order takes the PoS anglo-saxon unit price.
 */
export function computeCogsValue(input: {
  hasProduct: boolean;
  basePriceUnit: number;
  hasPosOrder: boolean;
  posAngloSaxonPriceUnit: number;
}): number {
  if (!input.hasProduct) {
    return input.basePriceUnit;
  }
  return input.hasPosOrder ? input.posAngloSaxonPriceUnit : input.basePriceUnit;
}

/** `_compute_name`: leave lines whose move belongs to a PoS session alone. */
export function selectAmlsForNameCompute<T extends { moveHasPosSession: boolean }>(
  moveLines: readonly T[],
): T[] {
  return moveLines.filter((line) => !line.moveHasPosSession);
}
