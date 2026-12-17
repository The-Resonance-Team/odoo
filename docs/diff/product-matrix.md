# product_matrix

Pure `product_matrix` template values live in
`packages/addon-product-matrix/lib/` and are exported from
`@odoo/addon-product-matrix`. The bus notification, recordsets, currency
conversion and context are supplied by the caller. Odoo references are to the
pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`.

"Verified against source" means the unit tests assert the behavior derived from
the cited source; it is not a differential claim against a running Odoo.

## Scope

`addons/product_matrix/models/product_template.py` (119 lines): the variant
warning, the combination count, the template matrix and the header cell. The
matrix dialog JavaScript, XML templates, SCSS and demo data are out of scope.

## Method mapping

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Too-many-combinations warning | `_create_variant_ids` (`:13-30`): purchase-ok templates over `MATRIX_COMBINATION_LIMIT` | `planTooManyCombinationsWarning`, `MATRIX_COMBINATION_LIMIT` | Ported for the selection and the message; `_bus_send` is out of scope. The title and message are the English msgids (translation is out of scope). Evidence: `tests/product-matrix.test.ts`. |
| Combination count | `_get_matrix_combination_count` (`:32-37`): `math.prod` of active values per line | `computeMatrixCombinationCount` | Ported. Gap: `valid_product_template_attribute_line_ids` and `_only_active` are resolved by the caller. Evidence: `tests/product-matrix.test.ts`. |
| Template matrix | `_get_template_matrix` (`:39-95`) | `buildTemplateMatrix` | Ported: the template-name header switch, one header cell per first-line value, the Cartesian product order, the shared-iterator `zip_longest` rows, the row header from `row[0][1:]`, and one cell per combination with `qty` 0 and the possibility checked before sorting. Gaps: `_only_active`, `valid_product_template_attribute_line_ids`, context keys, currency conversion and `_is_combination_possible` are caller-supplied. Evidence: `tests/product-matrix.test.ts`. |
| Grid header cell | `_grid_header_cell` (`:101-119`) | `gridHeaderCell` | Ported: names joined by ` • ` or a single space when empty, `display_extra` (true by default) gating the summed `price_extra`, and the converted price with the target currency id only for a truthy extra price. The sum uses CPython 3.12's compensated sum. Gap: `_convert` is a callback. Evidence: `tests/product-matrix.test.ts`. |
| Matrix dialog assets | `static/src/js/*`, `static/src/xml/*`, `static/src/scss/*` | none | Out of scope. |

Odoo has no Python behavioral test for this addon: `tests/common.py` only
builds a template with four attributes, so the cases are derived from the
source.

## Unknown

- `_only_active` (the active values) and `valid_product_template_attribute_line_ids`
  (lines with variants and active values) are not computed here; the caller's
  selection decides the matrix.
- `_is_combination_possible` is a callback; the no-variant, active-value and
  attribute-line filtering it performs are out of scope.
- Currency conversion (`fro_currency._convert`) is a callback; rounding and the
  company are not ported.
- The `qty` is always 0, as in Odoo's initial grid; quantities entered in the
  dialog are not ported.
- The JavaScript dialog's behavior is not compared.

## Intentional differences

- The cell passed to `isCombinationPossible` is not mutated by the later sort
  (Odoo sorts the same list in place after the check); the returned
  `ptavIds` are sorted exactly like Odoo's.
- Ids are numbers and cells are plain objects instead of recordsets and
  `dict`s.