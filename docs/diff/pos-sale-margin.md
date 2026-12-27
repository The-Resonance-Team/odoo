# POS sale margin

## Scope

Odoo 20 `pos_sale_margin` is a link module between Point of Sale and Sales
Margin (`depends: ['pos_sale', 'sale_margin']`, `auto_install: True`). It
extends the sales analysis report so POS order lines carry a `margin` value.

The rewrite adds `packages/addon-pos-sale-margin`: one root entry point,
`packages/addon-pos-sale-margin/index.ts`, with `lib/` private. Tests import
only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-pos-sale-margin` sits in tier 6, above
`addon-pos-sale` (tier 5, the POS sale report it extends) and `addon-sale-margin`
(tier 5, the sale-margin dependency declared by Odoo). `addon-sale-margin` is
not present in this branch.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_sale_margin/`). Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-pos-sale-margin` and
unit-tested; it does not mean the ORM/report SQL wiring around it is ported.

## Method mapping

### `sale.report` (`report/sale_report.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_fill_pos_fields` | `9-16` | `computePosReportMargin`, `selectPosMarginValue` | **Partially ported**: the field gate and the margin aggregate are ported. When `margin` is requested, margin is `SUM(l.price_subtotal - COALESCE(l.total_cost, 0) / CASE COALESCE(pos.currency_rate, 0) WHEN 0 THEN 1.0 ELSE pos.currency_rate END)`; otherwise the value is `NULL`. Gaps: the SQL query, `additional_fields` population, the super `_fill_pos_fields` concat, and the report model inheritance are the caller's. Evidence: `tests/pos-sale-margin.test.ts`. |

## Seams

- **`addon-pos-sale`** (`packages/addon-pos-sale`): the POS side of the sales
  report (`computePosReportRow`, `caseValueOrOne`) lives there. This package
  mirrors the same `caseValueOrOne` rule locally to keep the module small and
  avoid importing private report internals; the formula is identical.
- **`addon-sale-margin`**: not in this branch. Odoo `sale_margin` supplies the
  sale-report margin field and `margin` in `additional_fields`; that wiring is
  outside this port.

## Intentional differences

- The SQL aggregate is a pure sum over plain line inputs; the report query,
  GROUP BY and UNION remain the caller's responsibility.
- `marginRequested` is an explicit boolean instead of inspecting SQL field
  names. A non-requested margin returns `null` (Odoo `NULL`).
- `totalCost` defaults to `0` when missing/null (`COALESCE`), and
  `currencyRate` defaults to `1` when missing/null/zero (`CASE
  COALESCE(..., 0) WHEN 0 THEN 1.0 ELSE ... END`).

## Verified versus unknown

**Verified** by `packages/addon-pos-sale-margin/tests/` (2 describe blocks, 11
tests): the margin sum over multiple lines; currency-rate conversion; null/zero
/undefined currency rate falling back to 1; null/missing total cost treated as
0; empty lines; negative margin; fractional rates; and the requested/not-requested
field gate returning `null` vs the computed value.

**Unknown**: the real `additional_fields` contract and super query shape in an
installed Odoo report, the interaction with `sale_margin`'s own
`_fill_pos_fields` / column selection, report view behavior, and values in a
live database. No differential run against a live Odoo is included.

Evidence: `odoo-old/addons/pos_sale_margin/report/sale_report.py` and the
tests under `packages/addon-pos-sale-margin/tests/`.
