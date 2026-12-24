# Sale expense margin

Pure `sale_expense_margin` behavior lives in
`packages/addon-sale-expense-margin/lib/` and is exported from
`@odoo/addon-sale-expense-margin`. The functions take plain values: no
recordsets, ORM compute wiring, currency-rate search, database or translations.
Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/sale_expense_margin/`).

"Ported, verified" means the listed unit tests assert the behavior derived
from the cited source; it is not a differential claim against a running Odoo.

## Scope

The addon has two model extensions: propagating `expense_id` into the sale
order line values generated when reinvoicing an expense
(`models/account_move_line.py`, 14 lines) and overriding the unit cost
(`purchase_price`) of expense-backed sale order lines with the expense's
untaxed amount per unit (`models/sale_order_line.py`, 19 lines). The manifest
declares `depends: ['sale_expense', 'sale_margin']` and `auto_install: True`;
the addon tier in `.dependency-cruiser.cjs` is Tier 1 because the pure port
imports no other package.

## Method mapping

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `AccountMoveLine._sale_prepare_sale_line_values` | `models/account_move_line.py:10-14` | `prepareExpenseSaleLineValues` in `lib/account-move-line.ts` | **Ported, verified**: when `expense_id` is set, adds `expenseId` to the values from `super`; otherwise returns them unchanged. Evidence: `tests/account-move-line.test.ts`, 3 tests. |
| `SaleOrderLine._compute_purchase_price` | `models/sale_order_line.py:11-19` | `partitionExpenseLines`, `computeExpenseUnitCost`, `computeExpensePurchasePrice` in `lib/sale-order-line.ts` | **Ported, verified**: splits the lines with `expense_id` from those delegated to `super`, divides `untaxed_amount_currency` by `quantity or 1.0` with Python float truthiness, and hands the result to the `_convert_to_sol_currency` callback. Evidence: `tests/sale-order-line.test.ts`, 6 tests, after `test_expense_reinvoice_purchase_price` (`tests/test_so_expense_purchase_price.py:14-86`), whose four expense lines expect `[86.96, 100.0, 869.5666667, 1000.0]`. |
| `SaleOrderLine.expense_id` field | `models/sale_order_line.py:9` | none | **Gap**: `fields.Many2one('hr.expense')` is schema, not pure behavior. |
| `__manifest__.py`, `__init__.py`, `models/__init__.py`, `tests/__init__.py` | `__manifest__.py:1-10`, `__init__.py:1-5`, `models/__init__.py:1-5`, `tests/__init__.py:1-5` | none | **Out of scope**: addon metadata, auto-install and module imports; the tier order represents the dependency declaration. |
| Translations | `i18n/` | none | **Out of scope**: i18n. |

## Gaps

- `sale.order.line.expense_id` (`models/sale_order_line.py:9`) is a storage field;
  the pure helpers receive the expense id or expense values as plain arguments.
- Both extensions call `super()`: `account.move.line._sale_prepare_sale_line_values`
  (`odoo-old/addons/sale/models/account_move_line.py:227-253`) and
  `sale.order.line._compute_purchase_price`
  (`odoo-old/addons/sale_margin/models/sale_order_line.py:43-59`). Their base
  values and non-expense purchase prices are caller inputs; `partitionExpenseLines`
  only decides which lines go to `super`.
- `_convert_to_sol_currency` (`odoo-old/addons/sale/models/sale_order_line.py:2224-2245`)
  reads the sale line/order currency, order date and company and calls
  `currency._convert(round=False)`. The port exposes that step as an optional
  `convertToSolCurrency(amount, currencyId)` callback (identity when omitted).
- `hr.expense.untaxed_amount_currency` and `quantity` come from the expense's
  own tax and amount computes (`odoo-old/addons/hr_expense/models/hr_expense.py:742-765`).
  The Odoo test's 15% purchase-tax rounding is not recomputed; the untaxed
  amounts derived from that test are supplied directly.
- `@api.depends('is_expense')`, the stored computed `purchase_price` field and
  the field invalidation on expense writes are ORM behavior and stay with the
  caller.
- `sale_expense` reinvoicing mechanics (`_sale_can_be_reinvoice`,
  `_get_so_mapping_from_expense`, `_sale_determine_order`,
  `_sale_create_reinvoice_sale_line`), views, data and access rules belong to
  upstream Odoo addons and are out of scope.
- No runtime differential against Odoo was executed; expected values come from
  the pinned source.

## Intentional differences

- Odoo's `False` and empty recordsets are `null`; expense and currency ids are
  `bigint`.
- The port returns new objects and never mutates the value dictionaries or
  line lists it receives.
- Python float truthiness is preserved in `quantity or 1.0`: only 0/-0/null is
  falsy, so NaN propagates instead of being replaced by 1.0 as JavaScript's
  `||` would do.