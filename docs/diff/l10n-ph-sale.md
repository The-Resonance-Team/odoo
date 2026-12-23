# Philippines sale discount privileges

`packages/addon-l10n-ph-sale` ports the pure part of Odoo 20's
`l10n_ph_sale` addon ("Philippines - Discount Privileges on Sale Orders",
which depends on `l10n_ph_invoice` and `sale`). The public entry point is
`packages/addon-l10n-ph-sale/index.ts`; the modules under `lib/` stay
private. The shared privilege model, discount math, tax/price adaptation and
the generic wizard flow belong to the sibling `addon-l10n-ph-invoice` port;
this package only covers the sale-order wiring and the sale-line hooks.
Recordsets, ORM fields, views, access rules and translations are not ported,
so no database or endpoint behavior is claimed.

### Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's recorded values in
`packages/addon-l10n-ph-sale/tests/`; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `sale.order._compute_l10n_ph_has_discount_privilege` | `l10n_ph_sale/models/sale_order.py:13-20` | `hasDiscountPrivilege` | **Ported, verified** for draft/sent orders with and without a privileged line, confirmed/cancelled orders, and section/note lines that carry a privilege but are ignored. |
| `sale.order.action_open_discount_privilege_wizard` | `l10n_ph_sale/models/sale_order.py:22-30` with `_get_records_action` in `odoo/addons/base/models/ir_ui_view.py:3324-3344` | `discountPrivilegeWizardValues`, `discountPrivilegeWizardAction` | **Ported, verified** for the created wizard values (`order_id`), the action payload (type, model, target `new`, form view, res_id, name) and the copied context (defaulting to empty like `dict(env.context)`). The `env._` translation is not ported: the English source string is returned. |
| `sale.order.line._l10n_ph_skip_discount_amounts` | `l10n_ph_sale/models/sale_order_line.py:17-19` | `skipDiscountAmounts` | **Ported, verified** for product, section and note lines. |
| `sale.order.line._l10n_ph_get_discount_price_details` | `l10n_ph_sale/models/sale_order_line.py:21-42` | `discountPriceDetails` | **Ported, partly**: the returned tuple assembly is verified with the Odoo test values (20% privilege on a tax-included line, special privilege without fiscal position, 100% discount, no discount). The gross-amount recompute through the tax engine (lines 30-36) is a **Gap**: it needs the account tax engine (`addon-account`/`pkg-tax`) and the caller passes the gross amounts in. |
| `sale.order.line._compute_l10n_ph_discount_amounts` | `l10n_ph_sale/models/sale_order_line.py:44-53` | none | **Out of scope**: the override only calls `super()`; the discount amounts are the sibling package's `computeDiscountAmounts`. |
| `sale.order.line._prepare_invoice_line` (privilege propagation) | `l10n_ph_sale/models/sale_order_line.py:57-70` | `invoiceLinePrivilegeValues` | **Ported, verified** for a privileged line (privilege id, `Command.set` of the original tax ids, original price unit and discount), an empty original tax recordset, and a line without a privilege (returns null, values untouched). The ORM merge and the invoice creation stay in the caller. |
| `sale.order.line.l10n_ph_original_tax_ids` field | `l10n_ph_sale/models/sale_order_line.py:11-13` | none (payload above) | **Out of scope**: ORM field and relation table. Its `Command.set` payload is ported. |
| `l10n_ph.discount.privilege.wizard._get_document_fields` | `l10n_ph_sale/wizard/l10n_ph_discount_privilege_wizard.py:13-15` | `documentFields` | **Ported, verified** that `order_id` is appended without mutating the inherited list. The mutual-exclusion check itself is the sibling package's `checkDocumentFields`; with both `move_id` and `order_id` set it raises `ValidationError` in Odoo's test. |
| `l10n_ph.discount.privilege.wizard.create` (autopopulation) | `l10n_ph_sale/wizard/l10n_ph_discount_privilege_wizard.py:17-34` | `autopopulateWizardLineIds` | **Ported, verified** for the section/product/note/global-discount order of Odoo's wiring test (only product lines become `Command.create({"sale_order_line_id": ...})` lines, in order), explicit `line_ids`, no order, and an order with no product line (empty list, not null). |
| `l10n_ph.discount.privilege.wizard._check_can_modify` | `l10n_ph_sale/wizard/l10n_ph_discount_privilege_wizard.py:36-43` | `checkCanModify` | **Ported, verified** for draft/sent accepted, confirmed/cancelled rejected with Odoo's message, no order skipping the sale check, and the inherited error winning first. Odoo raises `UserError`; the port returns the message. The inherited check is passed in as `baseError` (owned by `addon-l10n-ph-invoice`). |
| `l10n_ph.discount.privilege.wizard._compute_available_filters` | `l10n_ph_sale/wizard/l10n_ph_discount_privilege_wizard.py:45-56` | `extendAvailableFilters` | **Ported, verified** that the sale-line products and categories are unioned after the inherited ones (Many2many `+=` semantics: base order first, no duplicates, input lists untouched). The inherited invoice-line computation is the sibling package's `computeAvailableFilters`. |
| `l10n_ph.discount.privilege.wizard.line._compute_category_id` | `l10n_ph_sale/wizard/l10n_ph_discount_privilege_wizard.py:67-69` | `lineSource` | **Ported indirectly**: the override only calls `super()`; the inherited compute reads `source.product_id.categ_id` through `_get_line_source`, so the sale behavior is the extended source selection. Assigning the category stays in the sibling package. |
| `l10n_ph.discount.privilege.wizard.line._get_line_source` | `l10n_ph_sale/wizard/l10n_ph_discount_privilege_wizard.py:71-73` | `lineSource` | **Ported, verified** for invoice-line precedence when both are set, the sale-line fallback, and no source. |
| `sale.order.discount._get_discountable_order_lines` | `l10n_ph_sale/wizard/sale_order_discount.py:9-13` | `discountableOrderLines` | **Ported, verified** that privileged lines are excluded while order is kept and the input is not mutated, for per-line and global discounts alike (Odoo's test checks both discount types). The Discounts wizard itself is `addon-sale`'s. |
| `sale.order.line._is_product_line` (sale core helper used by the wizard) | `odoo/addons/sale/models/sale_order_line.py:2251-2283` (`_is_product_line` :2251-2263, `_is_delivery` :2265-2268, `_is_downpayment` :2270-2273, `_is_discount_line` :2275-2278) | `isProductLine` | **Ported, verified** for a plain line and for section, note, delivery, down-payment and global-discount lines. The caller resolves the model-specific flags (`isDelivery`, `isDiscountLine`). |

### Verified versus unknown

Verified by `packages/addon-l10n-ph-sale/tests/` (4 files, 43 tests),
transcribing the values of
`l10n_ph_sale/tests/test_discount_privilege_wizard.py`
(`test_wizard_wiring_on_sale_order`,
`test_create_with_both_document_fields_raises_error`,
`test_apply_privilege_adapts_price_and_restores`,
`test_special_privilege_reports_on_gross_subtotal`,
`test_state_guards_and_button_visibility`, `test_invoice_propagation`,
`test_invoice_propagation_restores_on_invoice`,
`test_sale_discounts_skip_privileged_lines`) and the Odoo source constants.

Unknown or not implemented:

- ORM fields, compute/store wiring, recordset iteration, `ensure_one`,
  onchange/depends graphs, default values and translations.
- The tax-engine gross recompute of `_l10n_ph_get_discount_price_details`
  (base-line preparation, tax details and rounding) and the resulting
  price/tax adaptation: `addon-account`, `pkg-tax` and
  `addon-l10n-ph-invoice`.
- The generic wizard flow (previews, scopes, onchanges, apply/remove writes),
  the privilege model and the discount math matrix: `addon-l10n-ph-invoice`.
- The sale-order, sale-line and Discounts-wizard models themselves:
  `addon-sale`.
- Views (`views/sale_order_views.xml`), access rules
  (`security/ir.access.csv`) and `i18n/`: out of scope, they belong to the
  UI, authorization and translation layers.

Evidence: `odoo-old/addons/l10n_ph_sale/` (models, wizard, tests),
`odoo-old/addons/sale/models/sale_order_line.py`,
`odoo-old/odoo/addons/base/models/ir_ui_view.py`, and the tests under
`packages/addon-l10n-ph-sale/tests/`.
