# Philippines invoice discount privileges

`packages/addon-l10n-ph-invoice` ports the pure behavior of Odoo 20's
`l10n_ph_invoice` addon ("Philippines - Discount Privileges on Invoice"): the
SC/PWD/special discount privilege master data, the line scoping and previews of
its wizard, the privilege discount amounts, the tax and price-unit adjustments,
the discount allocation plan and the BIR CAS invoice report values.

The public entry point is `packages/addon-l10n-ph-invoice/index.ts`;
everything under `lib/` is private. The port takes plain values and returns
plain values or Odoo's constraint message: recordsets, ORM computes, SQL
constraints and writes stay in the caller.

The parent localization (`l10n_ph`) is a separate addon: the base BIR CAS
values that the invoice report override extends are an input of
`casInvoiceReportValues`, not re-ported here.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases are
checked against the Odoo method's output; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `account.move._compute_l10n_ph_has_discount_privilege` | `models/account_move.py:13-20` | `hasDiscountPrivilege` | **Ported, verified** for customer invoices, credit notes, vendor bills, receipts, section lines and empty privileges. |
| `account.move.action_open_discount_privilege_wizard` | `models/account_move.py:22-30` | none | **Out of scope**: creates a wizard record and returns a window action; no pure decision. |
| `account.move._l10n_ph_cas_get_invoice_report_values` | `models/account_move.py:32-68` | `casInvoiceReportValues` | **Ported, verified** against the report test numbers (mixed SC/special, PWD, no privilege, duplicate and unresolved tax groups). The parent method's base values are an input. |
| `account.move.line._l10n_ph_skip_discount_amounts` | `models/account_move_line.py:17-19` | `skipDiscountAmounts` | **Ported, verified** for product/section lines on sale and non-sale documents. |
| `account.move.line._l10n_ph_get_discount_price_details` | `models/account_move_line.py:21-43` | `discountPriceDetails` | **Ported, verified** for the 125, 89.29, 22.32, 446.43 and 60 vectors. Uses addon-account's `prepareProductBaseLine` and pkg-tax's raw tax details; the tax engine is not reimplemented. |
| `account.move.line._compute_l10n_ph_discount_amounts` | `models/account_move_line.py:45-55` | `computeDiscountAmounts` | **Ported**: the move-line method only calls super; the mixin holds the logic. |
| `account.move.line._compute_discount_allocation_needed` | `models/account_move_line.py:58-121` | `discountAllocationPlan` | **Ported, verified** for the two entry rows, a credit-note sign, a multi-currency rate and a privilege without account. Writing the journal items and the dirty flags is the caller's. |
| `l10n_ph.discount.privilege._check_discount_amount` | `models/l10n_ph_discount_privilege.py:63-71` | `checkDiscountAmount` | **Ported, verified** for 0, a negative value, 1.1, 0.2 and the 1.0 boundary. |
| `l10n_ph.discount.privilege._l10n_ph_get_applied_category_ids` | `models/l10n_ph_discount_privilege.py:73-83` | `expandCategoryIds` | **Ported, verified** for a three-level tree and a sibling. The `child_of` search becomes pure tree expansion from a caller-supplied parent map. |
| `unique(name, company_id)` | `models/l10n_ph_discount_privilege.py:59-61` | none | **Out of scope**: SQL unique constraint, owned by the schema. |
| `l10n_ph.discount.privilege.line.mixin._l10n_ph_skip_discount_amounts` hook | `models/l10n_ph_discount_privilege_line_mixin.py:56-63` | `skipDiscountAmounts` input | **Ported** as a seam: the abstract hook is supplied by each concrete line model. |
| `..._l10n_ph_get_discount_price_details` hook | `models/l10n_ph_discount_privilege_line_mixin.py:65-79` | `discountPriceDetails` | **Ported** with the concrete account.move.line hook. |
| `..._compute_l10n_ph_discount_amounts` | `models/l10n_ph_discount_privilege_line_mixin.py:81-105` | `computeDiscountAmounts` | **Ported, verified** for skipped, privileged and regular lines. |
| `..._adjust_price_unit_from_privilege` | `models/l10n_ph_discount_privilege_line_mixin.py:111-135` | `adjustPriceUnitFromPrivilege` | **Ported, verified** for the 750/12% included to 0% case (669.64), a remembered unit restore and a re-application from the pre-any-privilege taxes. |
| `..._adjust_taxes_from_privilege` | `models/l10n_ph_discount_privilege_line_mixin.py:137-151` | `adjustTaxesFromPrivilege` | **Ported, verified** for a two-tax map, a restore and a no-fiscal-position case. |
| `..._l10n_ph_get_preview_discount_amount` | `models/l10n_ph_discount_privilege_line_mixin.py:153-164` | `previewDiscountAmount` | **Ported, verified** for an empty privilege, 20% of 1000 and 5% of 500. |
| `account.chart.template._get_ph_discount_privileges` | `models/template_ph.py:11-33` | `PH_DISCOUNT_PRIVILEGE_TEMPLATES` | **Ported** as typed data (three privileges, values and xmlids). The chart-template loader is out of scope. |
| `wizard._compute_l10n_ph_document_company_currency` | `wizard/l10n_ph_discount_privilege_wizard.py:65-69` | `documentCompanyCurrency` | **Ported, verified** for document values and the environment fallback. |
| `wizard._compute_has_applied_privileges` | `wizard/l10n_ph_discount_privilege_wizard.py:71-76` | `linesHaveAppliedPrivileges` | **Ported, verified** for empty, false and one true line. |
| `wizard._compute_available_filters` | `wizard/l10n_ph_discount_privilege_wizard.py:78-86` | `computeAvailableFilters` | **Ported, verified** for duplicates and empty values. Recordset ordering is the caller's. |
| `wizard._compute_scope_category_ids` | `wizard/l10n_ph_discount_privilege_wizard.py:88-96` | `expandCategoryIds` | **Ported** by the same tree expansion as the privilege categories. |
| `wizard._get_document_fields` | `wizard/l10n_ph_discount_privilege_wizard.py:98-107` | `documentFields` input | **Ported** as an extensible list: other addons add their document field. |
| `wizard._get_document` | `wizard/l10n_ph_discount_privilege_wizard.py:109-117` | `getDocument` | **Ported, verified** for the first set field and the empty fallback. |
| `wizard._check_document_fields` | `wizard/l10n_ph_discount_privilege_wizard.py:119-142` | `checkDocumentFields` | **Ported, verified** for zero, one and two set fields with Odoo's messages. |
| `wizard.create` (line autopopulation) | `wizard/l10n_ph_discount_privilege_wizard.py:144-160` | `autopopulateWizardLineIds` | **Ported, verified** for product lines minus discount lines and for a given line_ids/move. The ORM create is out of scope. |
| `wizard._line_matches_scope` | `wizard/l10n_ph_discount_privilege_wizard.py:162-172` | `lineMatchesScope` | **Ported, verified** for all, category (child category) and product scopes, including an empty product selection. |
| `wizard._privilege_applies_to_line` | `wizard/l10n_ph_discount_privilege_wizard.py:174-199` | `privilegeAppliesToLine` | **Ported, verified** for a category restriction, a mapped tax, an unmapped tax and an empty tax map. |
| `wizard._get_preview_privilege_for_line` | `wizard/l10n_ph_discount_privilege_wizard.py:201-209` | `previewPrivilegeForLine` | **Ported, verified** for a selected privilege, no selection and a non-matching selection. |
| `wizard._check_can_modify` | `wizard/l10n_ph_discount_privilege_wizard.py:211-220` | `checkCanModify` | **Ported, verified** for draft sale documents, posted documents and vendor bills. |
| `wizard._check_scope_inputs` | `wizard/l10n_ph_discount_privilege_wizard.py:222-227` | `checkScopeInputs` | **Ported, verified** for both scope messages and the all scope. |
| `wizard.action_confirm` | `wizard/l10n_ph_discount_privilege_wizard.py:229-296` | `planApplyPrivileges` | **Ported as a write plan, verified** for a plain apply, a fiscal-position apply, a removal, a no-match error, a posted document, the no-op close and a missing scope. The writes and the wizard close are the caller's. |
| `wizard.action_remove_all` | `wizard/l10n_ph_discount_privilege_wizard.py:298-303` | `planRemoveAllPrivileges` | **Ported as a write plan, verified** for privileged, unprivileged and sourceless lines and a posted document. |
| `wizard._onchange_privilege_id` | `wizard/l10n_ph_discount_privilege_wizard.py:305-320` | `onchangePrivilegeScope` | **Ported, verified** for an overlap, no overlap, no privilege and no category. |
| `wizard.line._compute_name` | `wizard/l10n_ph_discount_privilege_wizard.py:363-366` | `wizardLineDisplay` | **Ported**, trivial label propagation. |
| `wizard.line._compute_category_id` | `wizard/l10n_ph_discount_privilege_wizard.py:368-373` | `wizardLineDisplay` | **Ported**, trivial category propagation. |
| `wizard.line._compute_preview_fields` | `wizard/l10n_ph_discount_privilege_wizard.py:375-397` | `previewWizardLine` | **Ported, verified** for the applied privilege, a selected one, a removal and a restricted selection. |
| `wizard.line._get_line_source` | `wizard/l10n_ph_discount_privilege_wizard.py:399-401` | `WizardLineState.source` input | **Ported** as a seam: the caller resolves the invoice line. |
| `wizard.line._remove_discount_privilege` | `wizard/l10n_ph_discount_privilege_wizard.py:403-423` | `removalWrite` | **Ported as a write plan, verified** for a privileged line and a line without privilege (null). |
| `wizard.line.action_remove_line_discount` | `wizard/l10n_ph_discount_privilege_wizard.py:425-435` | none | **Out of scope**: sets the remove flag and reopens the wizard; the flag is caller state. |

## Verified versus unknown

Verified by the files under `packages/addon-l10n-ph-invoice/tests/`: the
constraint boundary, category expansion, every scope decision, the discount
amounts against Odoo's expected values, the price-unit adaptation vector, the
tax mapping, the allocation rows and signs, the report breakdown of
`test_invoice_with_all_privileges`, the PWD label, and the wizard plans for
apply, fiscal-position apply, remove, remove-all and their error branches.

Unknown or not implemented:

- ORM field definitions, computes and stores, recordsets, `Command` values,
  cache invalidation and the `discount_allocation_dirty` write.
- SQL constraints (unique privilege name per company), `ondelete="restrict"`,
  company record rules and access groups.
- Views, the QWeb BIR invoice and reprint, menus, security csv and i18n.
- The chart-template loader that creates the three privileges, their fiscal
  position and accounts from `PH_DISCOUNT_PRIVILEGE_TEMPLATES`.
- Translations: Odoo's `env._` strings are returned in English.
- Floating-point ties in the tax-engine calls beyond the transcribed vectors,
  and `code` taxes whose formula needs a product (this path passes no product).

Evidence: `odoo-old/addons/l10n_ph_invoice` (models, wizard, views, tests),
`odoo-old/addons/l10n_ph/models/account_move.py`,
`odoo-old/addons/account/models/account_tax.py`,
`odoo-old/addons/account/models/account_move.py`,
`odoo-old/addons/account/models/partner.py`, and the tests under
`packages/addon-l10n-ph-invoice/tests/`.
