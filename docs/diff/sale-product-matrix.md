# sale_product_matrix

Pure `sale_product_matrix` behavior lives in
`packages/addon-sale-product-matrix/lib/` and is exported from
`@odoo/addon-sale-product-matrix`. Recordsets, onchanges, `default_get`,
product variant creation, writes, the matrix configurator service, assets and
QWeb views are supplied by the caller. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`.

"Verified against source" means the unit tests assert the behavior derived from
the cited source; it is not a differential claim against a running Odoo.

## Scope

`addons/sale_product_matrix` in Odoo 20: `models/product_template.py`,
`models/sale_order_line.py`, `models/sale_order.py`,
`static/src/js/sale_product_mixin.js`, plus views, a report template, demo
data and translations. Odoo ships no `tests/` directory for this addon, so
every case was derived from the source; the JavaScript mixin has no tests
either. The matrix data structure itself is `addon-product-matrix`'s
`TemplateMatrix`.

## Method mapping

| Behavior | Odoo 20 | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `product_add_mode` selection, string, default, help | `product_template.py:9-15` | `PRODUCT_ADD_MODE_SELECTION`, `PRODUCT_ADD_MODE_FIELD_STRING`, `PRODUCT_ADD_MODE_DEFAULT`, `PRODUCT_ADD_MODE_HELP` | Ported, verified: both selection pairs in source order, the English string, default and help text. The field and its storage are a Gap. Evidence: `tests/product-add-mode.test.ts`. |
| `get_single_product_variant` `mode` key | `product_template.py:17-23` | `computeSingleProductVariantMode` | Ported, verified: `product_add_mode` only for a template with configurable attributes, else `configurator`. The base returned dict and the recordset stay with the caller. Evidence: `tests/product-add-mode.test.ts`. |
| `sale.order.line.product_add_mode` related field | `sale_order_line.py:9-11` | none | Gap: a related ORM field (`product_template_id.product_add_mode`); the pure value is the template's mode. |
| `report_grids` field default | `sale_order.py:14` | `REPORT_GRIDS_DEFAULT` | Ported, verified: true, and the default of `planReportMatrices`' `reportGrids` input. Evidence: `tests/matrix.test.ts`. |
| `grid_product_tmpl_id` field | `sale_order.py:26` | none | Gap: non-stored many2one. `planGridLoad` takes the template id as a plain value. |
| `grid_update` field default | `sale_order.py:28` | `GRID_UPDATE_DEFAULT` | Ported, verified: false, and the value `planGridLoad` plans. Evidence: `tests/grid.test.ts`. |
| `grid` field | `sale_order.py:29-35` | `parseGrid`, `encodeGrid` | Ported, verified: the JSON read and write round-trip. The Char storage is a Gap; `json.dumps` formatting differs (see Differences). Evidence: `tests/grid.test.ts`. |
| `_set_grid_up` | `sale_order.py:37-43` | `planGridLoad` | Ported, verified: no template plans nothing, a template plans `grid_update = false` and the encoded matrix. `_get_matrix` is `fillMatrixQuantities`. Evidence: `tests/grid.test.ts`. |
| `_apply_grid` | `sale_order.py:45-133` | `planGridApplication`, `splitCombination`, `MultipleSaleLinesError` | Ported, verified: per-cell no-variant split, line matching (product, no-variant ids in order, no combo item), old quantity sum, no-change skip, removal in draft/sent, zeroing in other states, the multiple-lines error and new-line values with the grid sequence. `default_get`, `_create_product_variant` and the writes are Gaps supplied by the caller. Evidence: `tests/grid.test.ts`. |
| `has_ptavs` (nested in `_get_matrix`) | `sale_order.py:143-149` | `matchesAttributeCombination` | Ported, verified: the sorted union of no-variant and template attribute value ids. Evidence: `tests/matrix.test.ts`. |
| `_get_matrix` | `sale_order.py:135-165` | `fillMatrixQuantities` | Ported, verified: row header cells untouched, matching template lines summed into each matrix cell, combo item lines filling nothing, other templates ignored. `_get_template_matrix`, company and currency are the caller's. Evidence: `tests/matrix.test.ts`. |
| `get_report_matrixes` | `sale_order.py:167-191` | `planReportMatrices` | Ported, verified: `report_grids` gate, matrix-mode configurable templates in first-occurrence order, the more-than-one-line condition, the forced report context, and dropping rows whose cells after the header are all zero. Evidence: `tests/matrix.test.ts`. |
| JS `setup`, `_openGridConfigurator` | `sale_product_mixin.js:12-20` | none | Gap: the `useMatrixConfigurator` hook, the dialog service and `open(record, edit)` are browser services. |
| JS `_openProductConfigurator` decision | `sale_product_mixin.js:22-28` | `selectProductConfigurator` | Ported, verified: edit plus matrix mode opens the grid, every other case the product configurator. Evidence: `tests/sale-product-mixin.test.ts`. |
| JS `fieldDependencies` additions | `sale_product_mixin.js:34-46` | `PRODUCT_ADD_MODE_FIELD_DEPENDENCY` | Ported, verified: `{ name: 'product_add_mode', type: 'selection' }`. The widget patches are a Gap. Evidence: `tests/sale-product-mixin.test.ts`. |
| Views, report template, assets, demo data, translations | `views/*`, `report/*`, `data/*`, `i18n/*`, `__manifest__.py` | none | Out of scope: QWeb, assets and translations stay with the caller. |

## Gaps

- Storage: `product_add_mode` on `product.template` and the related
  `sale.order.line` field, `report_grids`, `grid_product_tmpl_id`, `grid`
  and `grid_update`. The package carries selections, defaults and the pure
  plans; the schema lives in `pkg-db`.
- `_apply_grid` ORM context: `self.env`, `Attrib.browse`,
  `product_template._create_product_variant`, `OrderLine.default_get` and
  the order-line writes/removals. The caller resolves values, creates the
  variant and applies the planned actions.
- `_create_product_variant` may return an empty recordset (`product.id` is
  False). The port's callback returns a product id; that empty case is not
  modeled.
- `_get_matrix` calls `_get_template_matrix` from `product_matrix`
  (`addon-product-matrix`), with the order company and currency and
  `display_extra_price=True`; the caller supplies the built matrix and the
  currency conversion.
- `_get_matrix` reads `line.combo_item_id` on the matching recordset. With one
  line the port is identical; with several Odoo would raise Expected singleton,
  while the port treats the cell as unfilled when any matching line is a combo
  item.
- The JavaScript matrix configurator hook, dialog, component patches, asset
  bundling and the report/view XML are out of scope.
- No Odoo test exists to port: the addon has no `tests/` directory in the
  pinned checkout.

## Intentional differences

- Data is immutable plain values: `fillMatrixQuantities` and
  `planReportMatrices` return new matrices instead of `cell.update(...)`, and
  `planGridApplication` returns actions instead of writing records.
- `encodeGrid` uses `JSON.stringify`: no `", "`/`": "` separators, no
  non-ASCII escaping and non-finite numbers become null instead of Python's
  `NaN`/`Infinity`. `_apply_grid` parses the value again, so the difference is
  not observable to it.
- The no-variant attribute ids compare in list order, as Odoo's recordset
  `ids` do; the caller decides the order it passes.
- Odoo's many2one empty value (False) is modeled as `null`.
