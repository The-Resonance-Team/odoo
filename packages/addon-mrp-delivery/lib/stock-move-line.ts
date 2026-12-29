// Pure port of Odoo 20 mrp_delivery's stock.move.line._compute_sale_price.
// Source: odoo-old/addons/mrp_delivery/models/stock_move_line.py:11-34.
//
// The override only handles move lines of kit (phantom BoM) moves: it
// repartitions each kit sale line's price_total over its components in
// proportion to their exploded list price, then hands the rounding residue to
// the first related move line. Everything else is left to the base
// stock_delivery compute, which is not part of this package. The ORM is the
// caller's: records arrive as plain values, _bom_find is a product -> phantom
// BoM map and currency rounding is a plain rounding value.

import { explodeBom } from '@odoo/addon-mrp';
import { computeQuantity } from '@odoo/addon-uom';
import { isCurrencyZero, roundCurrency } from '@odoo/pkg-currency';

import type { BomLineRef, BomRef } from '@odoo/addon-mrp';
import type { UnitOfMeasure } from '@odoo/addon-uom';

export interface SalePriceProduct {
  /** product.uom_id. */
  readonly uom: UnitOfMeasure;
  /** product.list_price. */
  readonly listPrice: number;
}

export interface SalePriceMoveLine {
  readonly id: bigint;
  /** move_id. */
  readonly moveId: bigint;
  /** product_id. */
  readonly productId: bigint;
  /** quantity, in uom_id. */
  readonly quantity: number;
}

export interface SalePriceMove {
  /** move_id.bom_line_id.bom_id.type, or null when the move has no BoM line. */
  readonly bomType: string | null;
  /** move_id.sale_line_id, or null for the empty recordset. */
  readonly saleLineId: bigint | null;
}

export interface SalePriceSaleLine {
  /** product_id, the sold kit product. */
  readonly productId: bigint;
  /** product_uom_id. */
  readonly productUom: UnitOfMeasure;
  /** product_uom_qty, in product_uom_id. */
  readonly productUomQty: number;
  /** price_total, tax included, in the sale line currency. */
  readonly priceTotal: number;
  /** currency_id.rounding. */
  readonly currencyRounding: number;
}

export interface KitSalePriceInput {
  /**
   * stock.move.line records in Odoo's _order (result_package_id desc, id):
   * the rounding residue goes to the first kit line of a sale line in this
   * order.
   */
  readonly moveLines: readonly SalePriceMoveLine[];
  /** stock.move records by id. */
  readonly movesById: ReadonlyMap<bigint, SalePriceMove>;
  /** sale.order.line records by id. */
  readonly saleLinesById: ReadonlyMap<bigint, SalePriceSaleLine>;
  /** product.product records by id (uom_id and list_price). */
  readonly productsById: ReadonlyMap<bigint, SalePriceProduct>;
  /**
   * mrp.bom._bom_find(products, company_id=..., bom_type='phantom'): product
   * id -> phantom BoM. A missing product is the empty mrp.bom _bom_find
   * returns by default, so its explosion contributes nothing.
   */
  readonly phantomBomsByProduct: ReadonlyMap<bigint, BomRef>;
  /** Phantom BoMs of nested kits, for mrp.bom.explode. */
  readonly phantomBomsForExplode?: ReadonlyMap<bigint, BomRef>;
  /** decimal.precision('Product Unit'). */
  readonly uomDigits: number;
  /** mrp.bom.line._skip_bom_line. */
  readonly shouldSkipLine?: (line: BomLineRef, currentProductId: bigint) => boolean;
}

export interface KitSalePricePlan {
  /** The computed sale_price by kit move line id. */
  readonly salePrices: ReadonlyMap<bigint, number>;
  /** The lines left to super()._compute_sale_price(), in input order. */
  readonly otherMoveLineIds: readonly bigint[];
}

/**
 * _compute_sale_price (stock_move_line.py:11-34): kit move lines get a share
 * of their sale line's price_total proportional to
 * product.list_price * quantity over the exploded BoM list price; when that
 * exploded price is zero they keep list_price * quantity. Each sale line's
 * accumulated rounding deviation is then added to its first kit move line
 * when the currency does not consider it zero.
 */
export function computeKitSalePrices(input: KitSalePriceInput): KitSalePricePlan {
  const getMove = (moveId: bigint): SalePriceMove => {
    const move = input.movesById.get(moveId);
    if (move === undefined) throw new Error(`missing stock move ${moveId}`);
    return move;
  };
  const getProduct = (productId: bigint): SalePriceProduct => {
    const product = input.productsById.get(productId);
    if (product === undefined) throw new Error(`missing product ${productId}`);
    return product;
  };
  const getSaleLine = (saleLineId: bigint): SalePriceSaleLine => {
    const saleLine = input.saleLinesById.get(saleLineId);
    if (saleLine === undefined) throw new Error(`missing sale order line ${saleLineId}`);
    return saleLine;
  };

  // kit_lines = self.filtered(lambda ml: ml.move_id.bom_line_id.bom_id.type == 'phantom')
  const kitLines: SalePriceMoveLine[] = [];
  const otherMoveLineIds: bigint[] = [];
  for (const moveLine of input.moveLines) {
    if (getMove(moveLine.moveId).bomType === 'phantom') kitLines.push(moveLine);
    else otherMoveLineIds.push(moveLine.id);
  }

  // for sol in kit_lines.move_id.sale_line_id: the exploded list price of the
  // sold kit, keyed like Odoo's defaultdict (null is the empty sale line).
  const explodedListPrice = new Map<bigint | null, number>();
  for (const moveLine of kitLines) {
    const saleLineId = getMove(moveLine.moveId).saleLineId;
    if (explodedListPrice.has(saleLineId)) continue;
    if (saleLineId === null) {
      explodedListPrice.set(null, 0);
      continue;
    }
    const saleLine = getSaleLine(saleLineId);
    const kitProduct = getProduct(saleLine.productId);
    const quantity = computeQuantity(saleLine.productUom, saleLine.productUomQty, kitProduct.uom, {
      digits: input.uomDigits,
    });
    let total = 0;
    const bom = input.phantomBomsByProduct.get(saleLine.productId);
    if (bom !== undefined) {
      const explosion = explodeBom({
        bom,
        productId: saleLine.productId,
        quantity,
        uomDigits: input.uomDigits,
        phantomBomsByProduct: input.phantomBomsForExplode,
        shouldSkipLine: input.shouldSkipLine,
      });
      for (const exploded of explosion.lines) {
        const component = getProduct(exploded.line.productId);
        const componentQty = computeQuantity(exploded.line.uom, exploded.qty, component.uom, {
          digits: input.uomDigits,
        });
        total += componentQty * component.listPrice;
      }
    }
    explodedListPrice.set(saleLineId, total);
  }

  const salePrices = new Map<bigint, number>();
  const deviation = new Map<bigint, number>();
  for (const moveLine of kitLines) {
    const saleLineId = getMove(moveLine.moveId).saleLineId;
    const product = getProduct(moveLine.productId);
    const explodedPrice = explodedListPrice.get(saleLineId) ?? 0;
    if (explodedPrice !== 0) {
      if (saleLineId === null) {
        throw new Error('a kit line without a sale line cannot have an exploded price');
      }
      const saleLine = getSaleLine(saleLineId);
      const pricePercentage = (product.listPrice * moveLine.quantity) / explodedPrice;
      const exactPrice = pricePercentage * saleLine.priceTotal;
      const salePrice = roundCurrency(exactPrice, saleLine.currencyRounding);
      salePrices.set(moveLine.id, salePrice);
      deviation.set(saleLineId, (deviation.get(saleLineId) ?? 0) + exactPrice - salePrice);
    } else {
      salePrices.set(moveLine.id, product.listPrice * moveLine.quantity);
    }
  }

  // The rounding error is added to the first related move line when relevant.
  for (const [saleLineId, amount] of deviation) {
    const saleLine = getSaleLine(saleLineId);
    if (isCurrencyZero(amount, saleLine.currencyRounding)) continue;
    const firstMoveLine = kitLines.find(
      (moveLine) => getMove(moveLine.moveId).saleLineId === saleLineId,
    );
    if (firstMoveLine === undefined) {
      throw new Error(`no kit move line for sale order line ${saleLineId}`);
    }
    const salePrice = salePrices.get(firstMoveLine.id);
    if (salePrice === undefined) {
      throw new Error(`no sale price for stock move line ${firstMoveLine.id}`);
    }
    salePrices.set(firstMoveLine.id, roundCurrency(salePrice + amount, saleLine.currencyRounding));
  }

  return { salePrices, otherMoveLineIds };
}
