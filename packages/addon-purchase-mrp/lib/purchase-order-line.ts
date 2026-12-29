// Pure ports of the Odoo 20 purchase_mrp extensions of purchase.order.line
// that are not kit quantity math: the received-quantity selection, the
// procurement quantity, the upstream document link and the sale-line hook.
// Source: odoo-old/addons/purchase_mrp/models/purchase.py:56-133.
// Recordsets stay in the caller: lines, moves and BoMs are plain values.

import type { BomLineRef, BomRef } from '@odoo/addon-mrp';
import type { UnitOfMeasure } from '@odoo/addon-uom';

import {
  computeKitQuantitiesFromMoves,
  type KitMoveFacts,
  type ResolveProductUom,
} from './kit-quantities';

export interface QtyReceivedLineFacts {
  /** purchase.order.line.id. */
  readonly id: bigint;
  /** purchase.order.line.qty_received_method. */
  readonly qtyReceivedMethod: string;
  /** purchase.order.line.state. */
  readonly state: string;
  readonly companyId: bigint;
  readonly productId: bigint;
  /** move_ids is non-empty. */
  readonly hasMoves: boolean;
  /** purchase.order.line.move_ids. */
  readonly moves: readonly KitMoveFacts[];
  /** purchase.order.line.product_uom_qty, in uom. */
  readonly productUomQty: number;
  /** purchase.order.line.uom_id. */
  readonly uom: UnitOfMeasure;
}

export interface PrepareQtyReceivedInput {
  readonly lines: readonly QtyReceivedLineFacts[];
  /**
   * mrp.bom._bom_find(products, company_id=..., bom_type='phantom') per
   * company: company id -> product id -> phantom BoM.
   */
  readonly kitBomByCompanyProduct: ReadonlyMap<bigint, ReadonlyMap<bigint, BomRef>>;
  readonly phantomBomsByProduct: ReadonlyMap<bigint, BomRef>;
  /** super()._prepare_qty_received() for the non-kit lines: line id -> qty. */
  readonly baseInvoicedQties: ReadonlyMap<bigint, number>;
  readonly productUnitDigits: number;
  readonly resolveProductUom: ResolveProductUom;
  readonly shouldSkipLine?: (line: BomLineRef, currentProductId: bigint) => boolean;
}

/**
 * _prepare_qty_received (purchase.py:72-90): a stock-move line with moves that
 * is not cancelled and whose product has a phantom BoM is received as a kit
 * quantity; every other line keeps the quantity computed by super(). The
 * returned map merges both, kit values overriding.
 */
export function prepareQtyReceived(input: PrepareQtyReceivedInput): ReadonlyMap<bigint, number> {
  const result = new Map(input.baseInvoicedQties);
  for (const line of input.lines) {
    if (line.qtyReceivedMethod !== 'stock_moves' || !line.hasMoves || line.state === 'cancel') {
      continue;
    }
    const kitBom = input.kitBomByCompanyProduct.get(line.companyId)?.get(line.productId);
    if (kitBom === undefined) continue;
    result.set(
      line.id,
      computeKitQuantitiesFromMoves({
        moves: line.moves,
        productId: line.productId,
        productUomQty: line.productUomQty,
        lineUom: line.uom,
        kitBom,
        phantomBomsByProduct: input.phantomBomsByProduct,
        productUnitDigits: input.productUnitDigits,
        resolveProductUom: input.resolveProductUom,
        shouldSkipLine: input.shouldSkipLine,
      }),
    );
  }
  return result;
}

/**
 * _prepare_stock_moves (purchase.py:92-100) production group propagation: when
 * the order's referenced moves share exactly one production group, that id is
 * copied on every prepared move. Null means no value to copy.
 */
export function computeProductionGroupId(
  referenceMoveProductionGroupIds: readonly bigint[],
): bigint | null {
  return referenceMoveProductionGroupIds.length === 1
    ? (referenceMoveProductionGroupIds[0] ?? null)
    : null;
}

export interface PreparedMoveFacts {
  readonly productId: bigint;
  readonly bomLineId: bigint | null;
}

/**
 * _prepare_stock_moves (purchase.py:101-109) kit component mapping: the
 * exploded phantom BoM lines give each component product its BoM line id.
 * Products without an exploded line keep their values.
 */
export function applyKitComponentBomLines<T extends PreparedMoveFacts>(
  moves: readonly T[],
  componentBomLineByProductId: ReadonlyMap<bigint, bigint>,
): T[] {
  return moves.map((move) => {
    const bomLineId = componentBomLineByProductId.get(move.productId);
    return bomLineId === undefined ? move : { ...move, bomLineId };
  });
}

export interface QtyProcurementKitInput {
  /** Whether _bom_find found a phantom BoM for the line product. */
  readonly hasKitBom: boolean;
  /**
   * env.context['previous_product_qty']: line id -> quantity, or null when the
   * key is absent.
   */
  readonly previousProductQty: ReadonlyMap<bigint, number> | null;
  readonly lineId: bigint;
  /** super()._get_qty_procurement(). */
  readonly baseQtyProcurement: number;
}

/**
 * _get_qty_procurement (purchase.py:114-123): for a kit whose quantity changed,
 * the quantity before the update is returned; otherwise super()'s value.
 */
export function computeQtyProcurement(input: QtyProcurementKitInput): number {
  if (input.hasKitBom && input.previousProductQty !== null) {
    return input.previousProductQty.get(input.lineId) ?? 0;
  }
  return input.baseQtyProcurement;
}

export interface UpstreamDocument {
  readonly documentId: bigint;
  readonly responsibleId: bigint | null;
  readonly visited: readonly bigint[];
}

/**
 * _get_upstream_documents_and_responsibles (purchase.py:111-112): the order
 * itself, its salesperson and the visited set, as one plain entry.
 */
export function computeUpstreamDocuments(
  orderId: bigint,
  userId: bigint | null,
  visited: readonly bigint[],
): UpstreamDocument[] {
  return [{ documentId: orderId, responsibleId: userId, visited }];
}

/**
 * _get_sale_order_line_product (purchase.py:132-133): the purchase_mrp hook
 * returns no product; sale_mrp overrides it and is out of scope.
 */
export function getSaleOrderLineProduct(): null {
  return null;
}
