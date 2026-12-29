# pos_sale_delivery — Odoo parity diff

> Compared against Odoo 20 addon `pos_sale_delivery` at pinned ref `67611077d3ee`.
> Source: `odoo-old/addons/pos_sale_delivery/` (manifest, `models/sale_order.py`, `models/pos_order.py`).
> This package ports only the pure/domain decisions; ORM overrides, POS UI, and DB wiring are out of scope.

## Scope (ported)

| Odoo surface | Ported as | Status | Evidence |
| --- | --- | --- | --- |
| `sale.order._compute_amount_total` delivery-line price adjustment for POS-linked orders with `amount_unpaid` | `adjustDeliveryLinePriceForPosUnpaid` computes `price_unit = amount_unpaid - (amount_untaxed - line.price_unit)` for the single delivery line; returns `null` when the Odoo guards do not apply | ported (pure decision) | `lib/delivery-adjustment.ts`, `tests/delivery-adjustment.test.ts` ("adjusts the single delivery line...", "positive delivery residual") |
| Guard: skip when `amount_unpaid` is falsy or order has no POS order lines | Same falsy/`hasPosOrderLines` guard | ported | `lib/delivery-adjustment.ts`, tests "skips when there is no unpaid residual", "skips when the order is not linked to POS lines" |
| Guard: skip when more than one delivery line exists | `deliveryLines.length !== 1` -> `null` | ported | `lib/delivery-adjustment.ts`, test "skips when more than one delivery line exists (Odoo ambiguity guard)" |
| `pos.order._prepare_invoice_vals` copies `sale_order_id.carrier_id` to invoice `delivery_carrier_id` | `resolveInvoiceDeliveryCarrierId` returns the sale order carrier id (or `null`) | ported (pure decision) | `lib/delivery-adjustment.ts`, `tests/delivery-adjustment.test.ts` ("copies the sale order carrier id...") |

## Intentional differences / not ported

| Odoo surface | Status | Notes / evidence |
| --- | --- | --- |
| `sale.order._compute_amount_total` ORM override and `@api.depends` recomputation | intentional difference (not ported) | No ORM/runtime in this repo; function returns the price decision only. Caller/runtime must apply the price and recompute totals/taxes as Odoo's `super()._compute_amount_total()` does. Evidence: Odoo `models/sale_order.py` calls `super()` after mutating the line. |
| `pos.order._prepare_invoice_vals` ORM override / account.move creation | intentional difference (not ported) | No POS order/invoice ORM. Carrier resolution is exposed as a pure value; invoice creation wiring is runtime-owned. Evidence: Odoo `models/pos_order.py`. |
| Delivery line identification (`is_delivery` field) and carrier line creation (`set_delivery_line` / `_create_delivery_line`) | not ported | Lives in `stock_delivery`/sale runtime. This bridge consumes the `isDelivery` flag as input; it does not create or persist delivery lines. |
| POS UI / shipping screen / carrier selection in POS frontend | not ported | `pos_sale_delivery` has no frontend in Odoo 20 (no `static/`); POS shipping UX is owned by `pos_sale` / POS runtime. |
| Tax recomputation on the adjusted delivery line | unknown (runtime-coupled) | Odoo recomputes amounts via `super()._compute_amount_total()` after price mutation; tax mapping depends on fiscal position/product/tax engine not modeled here. Marked unknown rather than asserted. |
| Multi-delivery-line orders (>1) | intentional difference (guarded) | Odoo explicitly skips adjustment when `len(delivery_lines) > 1`; we mirror the skip. No alternative strategy is invented. |

## Evidence

- Odoo 20 source: `/home/xiro/workspace/odoo-rewrite/odoo-old/addons/pos_sale_delivery` (ref `67611077d3ee`).
- Package: `packages/addon-pos-sale-delivery/` (`lib/delivery-adjustment.ts`, `tests/delivery-adjustment.test.ts`).
- Verification: `bun test` and `bun check` in `packages/addon-pos-sale-delivery` (see task report / CI log).
