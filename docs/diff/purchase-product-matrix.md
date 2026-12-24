# purchase_product_matrix

Pure `purchase_product_matrix` behavior lives in
`packages/addon-purchase-product-matrix/lib/` and is exported from
`@odoo/addon-purchase-product-matrix`. The purchase order records, the onchange
dispatch, the matrix dialog and its browser services stay with the caller.
Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`.

The Odoo addon depends on `purchase` and `product_matrix`; the rewrite package
imports `addon-product-matrix` and `pkg-tax` only, so it sits in addon tier 2.

"Verified against source" means the unit tests assert the behavior derived
from the cited source; it is not a differential claim against a running Odoo.

## Scope

- `addons/purchase_product_matrix/models/purchase.py` (162 lines): the grid
  fields and the onchange helpers, the grid application plan, the matrix
  quantity bookkeeping and the report filter.
- `addons/purchase_product_matrix/static/src/js/purchase_product_field.js`
  (67 lines) and its XML template: the product template update and
  configuration button decisions.
- The matrix JSON exchanged with `product_matrix`'s dialog
  (`static/src/js/product_matrix_dialog.js`, `matrix_configurator_hook.js`).

Out of scope: `views/purchase_views.xml`, `report/*.xml` (QWeb), `i18n/`,
`static/tests/tours/` and the OWL field component itself.

## Method mapping

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `purchase.order` grid fields | `purchase.py:21-23` | `PURCHASE_ORDER_MATRIX_FIELDS` | **Ported, verified** as field metadata: the three names, all non-stored, and `grid_update` default `false`. The ORM definitions are storage. Evidence: `tests/fields.test.ts`. |
| `_set_grid_up` | `purchase.py:25-29` | `planGridSetup` | **Ported, verified** for the decision: no selected template is `null`, otherwise `grid_update` resets to `false` and the encoded matrix is stored. Gaps: the `_get_matrix` call and the onchange dispatch. Evidence: `tests/grid.test.ts`. |
| `_must_delete_date_planned` | `purchase.py:31-32` | `mustDeleteDatePlanned` | **Ported, verified**: the inherited decision is a parameter and `grid` is added. Gap: purchase's own `order_line` decision stays in `addon-purchase`. Evidence: `tests/grid.test.ts`. |
| `_apply_grid` | `purchase.py:34-113` | `planGridApplication` | **Ported, verified** for the decision plan: the `grid and grid_update` guard is `shouldApplyGrid`, the payload is `decodeGridPayload`, and each dirty cell is compared with the matching lines' summed quantity. A difference removes the lines (draft/sent) or zeroes them, sets one line's quantity, or creates a line with the shared defaults, the grid sequence and Odoo field names. A product on several lines returns the ValidationError message. Gaps: variant creation (`resolveCell`), the ORM writes, `_product_id_change`, raising the ValidationError and the onchange. Evidence: `tests/apply-grid.test.ts`. |
| `_get_matrix` | `purchase.py:115-136` | `fillMatrixQuantities` | **Ported, verified**: lines are filtered on the template, matching cells take the summed `product_qty`, and cells without a match keep their quantity. Gaps: `_get_template_matrix` is `addon-product-matrix`'s `buildTemplateMatrix`; the company/currency context and the order line recordset are caller-supplied. Evidence: `tests/matrix-quantities.test.ts`. |
| `has_ptavs` (nested) | `purchase.py:116-121` | private in `fillMatrixQuantities` | **Ported, verified**: `pnav + ptav` is sorted and compared with the sorted cell ids. Evidence: `tests/matrix-quantities.test.ts`. |
| `get_report_matrixes` | `purchase.py:138-154` | `buildReportMatrices` | **Ported, verified**: one matrix per configurable template with more than one order line, keeping only rows with a non-zero quantity (negative quantities included). Gaps: the `show_template_name_in_grid` context and `_get_matrix` are supplied through `getMatrix`. Evidence: `tests/matrix-quantities.test.ts`. |
| `purchase.order.line` matrix fields | `purchase.py:160-162` | `PURCHASE_ORDER_LINE_MATRIX_FIELDS` | **Ported, verified** as field metadata: the related paths, the non-stored fields, the `purchase_ok` domain and the read-only many2many. The related computes are gaps. Evidence: `tests/fields.test.ts`. |
| Product field effect | `purchase_product_field.js:18-30` | `planProductTemplateUpdate` | **Ported, verified** for the decision: only an edited line with a non-empty field and a changed value reacts. Gaps: the OWL effect, the `currentValue` assignment and the ORM call. Evidence: `tests/product-field.test.ts`. |
| `_onProductTemplateUpdate` | `purchase_product_field.js:41-55` | `planProductTemplateUpdate` | **Ported, verified**: a single variant updates a different line product, an absent one opens the matrix non-editable. Gap: `product.template.get_single_product_variant` is a caller result. Evidence: `tests/product-field.test.ts`. |
| `onEditConfiguration` | `purchase_product_field.js:57-61` | `planEditConfiguration` | **Ported, verified**: a configurable template opens the editable matrix, otherwise nothing. Gap: the matrix configurator dialog. Evidence: `tests/product-field.test.ts`. |
| `configurationButtonHelp` | `purchase_product_field.js:34-36` | none | Out of scope: `_t("Edit Configuration")` is a translation. |
| `isConfigurableTemplate` | `purchase_product_field.js:37-39` | `planEditConfiguration` input | **Ported, verified** as the boolean input; reading `record.data.is_configurable_product` is the caller's. Evidence: `tests/product-field.test.ts`. |
| Template button condition | `purchase_product_field.xml:8` | `shouldShowConfigurationButton` | **Ported, verified**: `!readonly and isConfigurableTemplate`. Evidence: `tests/product-field.test.ts`. |
| Matrix wire format | `product_matrix_dialog.js:75-102`, `matrix_configurator_hook.js:7-18` | `encodeGridMatrix`, `decodeGridMatrix`, `decodeGridPayload` | **Ported, verified** for the JSON shape: the `{changes, product_template_id, sequence}` payload and the header/quantity cell keys (`ptav_ids`, `is_possible_combination`, `currency_id`, `price`). Gaps: the dialog DOM, hotkeys and record updates. Evidence: `tests/grid.test.ts`. |
| `test_purchase_matrix_ui` | `tests/test_purchase_matrix.py:14-43` | none | Gap: a tour plus variant creation, purchased quantities and PO line counts. |
| `test_translate_never_variant_attributes_on_pol` | `tests/test_purchase_matrix.py:45-69` | none | Gap: `purchase.order.line.label` is computed in `purchase` from translated product and attribute names. |

## Gaps

- Storage-backed behavior stays out: the ORM writes of `_apply_grid`
  (removing, zeroing, creating and updating lines, `self.update`), the
  `_product_id_change` price recompute and the onchange plumbing.
- `_create_product_variant(combination)` and
  `get_single_product_variant()` create or read records; the caller resolves a
  cell and reports the single variant.
- `default_get` on `purchase.order.line` is caller-supplied; the plan only
  merges it with the grid sequence and the cell values.
- The ValidationError is returned as its English msgid; the caller raises it.
- `product.template.attribute.value` browse and
  `_without_no_variant_attributes` are reduced to plain
  `{id, createVariant}` values; the combination resolve is the caller's.
- `_get_template_matrix(company_id, currency_id)` with the company/currency
  context and `show_template_name_in_grid` are caller-supplied matrices.
- The OWL component, `orm` service, matrix configurator, field registry and
  assets are not ported.
- Views, QWeb report templates, translations and the tour are not ported.
- The two Python tests assert UI and translation behavior; neither is ported.

## Intentional differences

- Ids are numbers and records are plain objects instead of recordsets.
- Pure functions do not mutate their inputs; Odoo mutates matrix cells, order
  lines and the grid payload in place.
- The matrix JSON is emitted without Python's `json.dumps` spaces; the JSON
  value is identical.
- The no-variant many2many comparison is order-insensitive; Odoo compares
  recordset id order.
- A malformed grid payload raises an `Error` instead of Python's
  `KeyError`/`JSONDecodeError`.
- `changedProductIds` is sorted; Odoo's set is used for membership only.
- Quantity cells are recognized by their `ptavIds` instead of a falsy `name`.
