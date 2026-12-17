# product_margin

Pure `product_margin` arithmetic lives in
`packages/addon-product-margin/lib/` and is exported from
`@odoo/addon-product-margin`. The SQL queries, the ORM compute wiring and the
margin wizard are not ported. Odoo references are to the pinned `odoo-old`
20.0 checkout at commit `67611077d3ee`.

"Verified against source" means the unit tests assert the behavior derived from
the cited source; it is not a differential claim against a running Odoo.

## Scope

`addons/product_margin/models/product_product.py` (219 lines): the computed
field declarations, the special sum aggregates, the read-group post-processing
and `_compute_product_margin_fields_values`. The wizard
(`wizard/product_margin.py`), views and the SQL are out of scope.

## Method mapping

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Margin fields | seventeen computed fields (`models/product_product.py:14-49`) | `ProductMarginValues` | Out of scope for storage and the ORM compute; the values are Ported in `computeProductMargin`. |
| Special sum aggregates | `_SPECIAL_SUM_AGGREGATES` (`:51-55`) | `SPECIAL_SUM_AGGREGATES`, `isSpecialSumAggregate` | Ported: the same thirteen `name:sum` specs. Evidence: `tests/product-margin.test.ts`, after `test_aggregates` (`tests/test_product_margin.py:50`). |
| Aggregate selection | `_read_group_select` (`:57-62`) | none | Out of scope: it returns the SQL `NULL` for the flagged specs. |
| `_read_group` post-processing | `_read_group` (`:64-90`) | `insertSpecialAggregates`, `sumSpecialAggregate` | Out of scope for the ORM read group (browse, compute trigger, recordsets); the sum-insert loop (`:82-89`) is Ported with CPython 3.12's compensated sum. Evidence: `tests/product-margin.test.ts`. |
| `_read_grouping_sets` post-processing | `_read_grouping_sets` (`:92-117`) | `insertSpecialAggregates`, `sumSpecialAggregate` | Same split: the ORM grouping is out of scope, the loop (`:105-115`) is Ported. Evidence: `tests/product-margin.test.ts`, after `test_product_margin_read_grouping_sets` (`:156`) whose grand total is 94200. |
| Context values | `date_from`, `date_to`, `invoice_state`, `force_company` (`:126-130,147-150`) | `computeMarginContext` | Ported: defaults are the current year and `open_paid`, `force_company` wins over the company. `today` is supplied. Evidence: `tests/product-margin.test.ts`. |
| Invoice state filters | `states`/`payment_states` per invoice state (`:136-146`) | `invoiceStateFilters` | Ported. Odoo passes `(None,)` for an unknown state and SQL `IN (NULL)` matches nothing; the port returns empty tuples, which is equivalent. Evidence: `tests/product-margin.test.ts`. |
| Margin query | `make_query` and the two `cr.execute` calls (`:155-194`) | none | Out of scope (SQL): currency rate materialization, `NULLIF` average, balance sign, and the date/payment/company filters. |
| Sale and purchase rows | the two loops (`:195-204`,`:206-212`) | `computeProductMargin` | Ported: Odoo's `and/or` truthiness and operation order for the averages, quantities, turnover, expected sale, gaps and rates. Evidence: `tests/product-margin.test.ts`, after `test_product_margin` (`:63`), `test_product_margin_negative_price_in_move_lines` (`:100`) and `test_sale_avg_price` (`:277`). |
| Per-product values | the final loop (`:213-218`): normal cost, purchase gap, expected margin and rate | `computeProductMargin` | Ported. `product.update(...)` (the write) is out of scope. Evidence: `tests/product-margin.test.ts`. |

## Unknown

- The SQL aggregation is not executed; the port starts from the query rows.
  Currency conversion of the average prices and the `display_type = 'product'`
  filter are therefore not compared with Odoo.
- `_read_group_select` and the ORM's `compute_value` trigger are not ported.
- The `records.mapped(field_name)` values are assumed to be floats; a
  `False`/`None` field value is treated as 0. Odoo would sum `False` as 0 and
  raise on `None`.

## Intentional differences

- Context keys are plain properties and dates are ISO strings; there is no
  environment or recordset.
- `sum()` goes through `@odoo/pkg-tax/python-sum`, the CPython 3.12 compensated
  sum, so a group can differ from a naive left-to-right addition in the last
  bit (Odoo runs Python 3.12).