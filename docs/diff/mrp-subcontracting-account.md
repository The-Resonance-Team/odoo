# MRP subcontracting account

Pure `mrp_subcontracting_account` behavior lives in
`packages/addon-mrp-subcontracting-account/lib/` and is exported from
`@odoo/addon-mrp-subcontracting-account`. The functions take plain values: no
ORM, recordset, database or translation. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/mrp_subcontracting_account/` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo.

## Seams

- **`addon-mrp-account`** (`packages/addon-mrp-account`): the base
  `_compute_bom_price` is `computeBomPrice`/`computeBomComponentsPrice`, and
  the base `_cal_price` is `computeCalPrice`; the extra cost produced here
  feeds its `extraCost` input. Storage, seller selection, currency conversion
  and the reception-move lookup stay with the caller.
- **`addon-uom`**: `_compute_price` is `computePrice`; UoMs and factors are
  caller-resolved.

## `product_product.py`

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_bom_price` | `product_product.py:8-16` | `computeSubcontractBomPrice`, `computeSubcontractSellerPriceAddition` in `lib/product.ts` | **Ported, verified** for the arithmetic: a subcontract BoM with a resolved seller adds the seller price (converted to the product UoM) to the mrp_account base price; a missing seller or a non-subcontract BoM leaves the base price untouched. Gap: `_select_seller`, currency conversion (`currency_id._convert`) and the BoM field reads are the caller's. Evidence: `tests/product-bom-price.test.ts`, 8 tests (Odoo cases: `test_subcontracting_account.py` `test_01_compute_price_subcontracting_cost`, `test_02_compute_price_subcontracting_cost`). |

## `mrp_production.py`

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_cal_price` | `mrp_production.py:10-25` | `computeSubcontractExtraCost` in `lib/mrp-production.ts` | **Ported, verified** for the extra-cost decision: a subcontract reception derives `extra_cost` from the bill/quotation values (their sum divided by quantity) or, when neither is present, from the resolved supplier price (falling back to the reception move's price unit); a non-subcontract reception returns null (no override). Gap: the finished-move filtering, the last-done reception lookup, `_get_value_from_account_move`, `_get_value_from_quotation`, `_select_seller`, the field writes and `super()._cal_price` (mrp_account's `computeCalPrice`) are the caller's. Evidence: `tests/mrp-production-extra-cost.test.ts`, 7 tests (Odoo cases: `test_subcontracting_account.py` flow tests). |

## Gaps

- **Storage-backed behavior (out of scope)**: models, tables, controllers, views,
  security access rules (`security/ir.access.csv`) and the i18n catalogs are not
  ported; only the pure decisions above are.
- **Currency conversion**: `seller_info['currency_id']._convert(...)` stays with
  the caller; the port accepts the already-converted seller price.
- **Seller selection**: `_select_seller` with `subcontractor_ids` stays with the
  caller; the port accepts the resolved seller or null.
- **Reception-move lookup**: filtering `move_finished_ids`/`move_dest_ids`,
  `_get_value_from_account_move` and `_get_value_from_quotation` stay with the
  caller.
- **Base behavior**: `super()._compute_bom_price` and `super()._cal_price` are
  `addon-mrp-account`'s `computeBomPrice`/`computeCalPrice` and are not
  reimplemented here.
