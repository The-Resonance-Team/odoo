# Sale expense

Pure `sale_expense` behavior lives in `packages/addon-sale-expense/lib/` and is
exported from `@odoo/addon-sale-expense`. The functions take plain values: no
ORM, recordset, database or translation. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/sale_expense/...` unless stated otherwise).

"Ported" means the pure body is in `addon-sale-expense` and unit-tested; it
does not mean the ORM wiring is ported.

## Scope

Odoo 20 `sale_expense` bridges `sale` and `hr_expense`: an employee expense
linked to a sale order is reinvoiced on it. This slice ports the pure decisions
of that bridge: whether a move line may be reinvoiced, how expense lines map to
their sale order, the sale line values an expense contributes, the split of
expense lines into their own forced-split batch, the reset of sale line
quantities, the expense and split computes, the product reinvoice policy
computes and tooltip, the sale order attachment/selection helpers and display
name search, the attachment selection wizard values and the attachment selector
field helpers.

The rewrite's storage already exists (`packages/pkg-db`). Storage is not
behavior. The package has one root entry point,
`packages/addon-sale-expense/index.ts`, with `lib/` private; tests import only
that root file. It sits in tier 5 of `.dependency-cruiser.cjs`, above
`addon-hr-expense` (tier 4), whose `SplitExpenseValues` type it reuses.

Out of scope: the record fields and their domains (`hr.expense.sale_order_id`,
`sale_order_line_id`, `attach_receipts_to_invoice`, `sale.order.expense_ids`,
`sale.order.line.expense_ids`, `hr.expense.split.sale_order_id`), the views,
security, assets and data XML, mail threading and tracking, the web client
component and its registry, and translation. The caller renders Odoo's
messages and applies the returned values.

## Method mapping

### `account.move.line`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_sale_can_be_reinvoice` | `9-20` | `canReinvoiceExpense` | **Ported, verified** for the expense branch: a sales-price or cost policy, a sale order on the expense and a product display line. The non-expense branch is sale's own method, a Gap below. Evidence: `tests/reinvoice.test.ts`. |
| `_get_so_mapping_from_expense` | `22-26` | `getSoMappingFromExpense` | **Ported, verified**: each expense-backed line maps to its expense's sale order or null (Odoo's `or None`); lines without an expense are absent. Evidence: `tests/reinvoice.test.ts`. |
| `_sale_determine_order` | `28-33` | `determineOrder` | **Ported, verified**: the invoice mapping is overridden by the expense mapping, keeping dict order. The invoice mapping and the ORM search are the caller's. Evidence: `tests/reinvoice.test.ts`. |
| `_sale_prepare_sale_line_values` | `35-49` | `prepareSaleLineValues` | **Ported, verified**: an expense line carries its name, a `set` command on its expense and its analytic distribution; the quantity is forced only for a sales-price policy with a truthy standard price. Evidence: `tests/test_reinvoice.py:185-201,410-451,543-563`; `tests/reinvoice.test.ts`. |
| `_sale_create_reinvoice_sale_line` | `51-58` | `getReinvoiceBatchPlan` | **Partially ported**: the two batches (normal lines, then expense lines with `force_split_lines`) in source order. The existing-line cache and search, the price computation and the sale line creation stay in the ORM. Evidence: `tests/test_reinvoice.py:339-409` (one expense per sale line); `tests/reinvoice.test.ts`. |

### `account.move`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_reverse_moves` | `9-12` | `planResetSolQuantities` | **Partially ported**: the shared reset plan (values and target lines); the move reversal itself is the caller's. Evidence: `tests/test_reinvoice.py:317-338`; `tests/hr-expense.test.ts`. |
| `button_draft` | `14-17` | `planResetSolQuantities` | **Partially ported**: same reset plan before the draft transition; the transition is the caller's. Evidence: `tests/test_reinvoice.py:203-226,263-284`; `tests/hr-expense.test.ts`. |
| `unlink` | `19-22` | `planResetSolQuantities` | **Partially ported**: same reset plan before the unlink; the unlink is the caller's. Evidence: `tests/hr-expense.test.ts`. |

### `hr.expense`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_can_be_reinvoiced` | `36-39` | `canBeReinvoiced` | **Ported, verified**: only a sales-price or cost policy reinvoices. The same function is the split's compute. Evidence: `tests/hr-expense.test.ts`. |
| `_compute_sale_order_id` | `41-45` | `computeSaleOrderId` | **Ported, verified**: a non-reinvoicable expense loses its sale order and sale order line; the others keep them. Evidence: `tests/hr-expense.test.ts`. |
| `_onchange_sale_order_id` | `47-51` | `getAnalyticDistributionResetIds` | **Ported, verified**: the unprotected lines are the ones to invalidate and recompute; those ORM calls are the caller's. Evidence: `tests/hr-expense.test.ts`. |
| `_sale_expense_reset_sol_quantities` | `53-66` | `planResetSolQuantities` | **Ported, verified**: distinct linked sale lines in first-occurrence order, with delivered and ordered quantities zeroed and the expenses cleared. The write access check and sudo write are the caller's. Evidence: `tests/test_reinvoice.py:203-226,263-284,317-338,339-409`; `tests/hr-expense.test.ts`. |
| `_get_split_values` | `68-73` | `getSplitValuesWithSaleOrder` | **Ported, verified**: every split line carries the expense's sale order (null when empty); the port copies instead of mutating. Evidence: `tests/hr-expense.test.ts`. |
| `_do_approve` | `75-84` | `getExpenseIdsNeedingAnalyticAccount`, `getSaleOrderAnalyticDistribution` | **Partially ported**: an expense with a sale order and an empty analytic distribution needs an account, which gets 100%. Creating the account from `_prepare_analytic_account_data` (addon-sale) and the approve write are the caller's. Evidence: `tests/hr-expense.test.ts`. |
| `action_open_sale_order` | `86-96` | `getOpenSaleOrderAction` | **Ported, verified**: the sale order form window action. The view id and display name are inputs. Evidence: `tests/hr-expense.test.ts`. |

### `hr.expense.split`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_values` | `12-16` | `getSplitWizardValues` | **Ported, verified**: the wizard values carry the split's sale order (null when empty). Evidence: `tests/hr-expense-split.test.ts`. |
| `_compute_can_be_reinvoiced` | `18-21` | `canBeReinvoiced` | **Ported, verified**: the shared hr.expense compute. Evidence: `tests/hr-expense.test.ts`. |
| `_compute_sale_order_id` | `23-26` | `computeSplitSaleOrderId` | **Ported, verified**: a non-reinvoicable split loses its order, otherwise it keeps it. Evidence: `tests/hr-expense-split.test.ts`. |

### `product.template`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_expense_policy_tooltip` | `12-29` | `computeExpensePolicyTooltip` | **Ported, verified**: no tooltip without an expensable product or policy, else the English msgid per policy; an unknown policy leaves it unset. Translation is the caller's. No Odoo test covers it. Evidence: `tests/product-template.test.ts`. |
| `_compute_visible_reinvoice_policy` | `31-35` | `computeVisibleReinvoicePolicy` | **Ported, verified**: an HR expense user sees it on expensable products; other products keep the base value. The group check is an input. No Odoo test covers it. Evidence: `tests/product-template.test.ts`. |
| `_compute_reinvoice_policy` | `37-40` | `computeReinvoicePolicy` | **Ported, verified**: a product that cannot be expensed has policy `no`. No Odoo test covers it. Evidence: `tests/product-template.test.ts`. |

### `sale.order`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_is_linked_to_expense_with_attachment` | `20-24` | `computeIsLinkedToExpenseWithAttachment` | **Ported, verified**: an order is linked when its not-yet-linked attachment list is non-empty (Odoo assigns the list to a Boolean; JS arrays are truthy, so the port tests length). Evidence: `tests/test_sale_expense.py:134-230`; `tests/sale-order.test.ts`. |
| `_get_expense_attachments_not_linked_yet` | `26-43` | `getExpenseAttachmentsNotLinkedYet` | **Ported, verified**: per order, the expense attachments whose checksum is not already attached. The `ir.attachment` read group is an input. Evidence: `tests/test_sale_expense.py:134-230`; `tests/sale-order.test.ts`. |
| `_search_display_name` | `45-59` | `expenseOrderQueryDomain`, `searchDisplayNameDomain` | **Ported, verified**: in the expense all-order context, a sale salesman who is not all-leads searches confirmed orders of allowed companies and returns an `id in` domain; negative operators return null (Odoo's `NotImplemented`); otherwise the base domain is kept. The base domain, matching ids and company ids are inputs. No Odoo test covers it. Evidence: `tests/sale-order.test.ts`. |
| `_compute_expense_count` | `61-69` | `computeExpenseCounts` | **Ported, verified**: the read-group count per order, zero without expenses. The read group is an input. Evidence: `tests/test_sale_expense.py:14-89`; `tests/sale-order.test.ts`. |
| `action_copy_reinvoiced_expense_receipts` | `71-79` | `planCopyReinvoicedExpenseReceipts` | **Ported, verified**: no expense attachment is an error, otherwise the selection wizard opens with the order. The wizard creation and action name/target are the caller's. Evidence: `tests/test_sale_expense.py:134-230`; `tests/sale-order.test.ts`. |

### `expense.attachment.selection.wizard`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_selected_attachments` | `16-24` | `computeSelectedAttachments` | **Ported, verified**: the not-yet-linked attachments of the wizard's order, all selected; none without an order. Evidence: `tests/test_sale_expense.py:134-230`; `tests/wizard.test.ts`. |
| `action_import_attachments` | `26-49` | `getSelectedAttachmentIds`, `planImportAttachments` | **Ported, verified**: only checked attachments that also belong to the order's expenses are copied, in expense attachment order, with `res_model`/`res_id` overrides; none raises. The access check, create/copy and message post are the caller's. Evidence: `tests/test_sale_expense.py:134-230`; `tests/wizard.test.ts`. |

### Attachment selector (JavaScript)

Source: `static/src/views/attachment_selector.js`.

| Odoo 20 member | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `items` getter | `18-20` | `getAttachmentItems` | **Ported, verified**: the field value or an empty list. Evidence: `tests/attachment-selector.test.ts`. |
| `isSelected` | `22-24` | `isAttachmentSelected` | **Ported, verified** as a faithful quirk: `includes` receives a predicate function, so it never matches an item and the result is always false. Evidence: `tests/attachment-selector.test.ts`. |
| `onChange` | `26-29` | `updateAttachmentSelection` | **Ported, verified**: the first loosely matching id gets the checked state; the port returns a new array and throws on a missing item where Odoo reads `undefined`. Evidence: `tests/attachment-selector.test.ts`. |

## Gaps

- `_sale_can_be_reinvoice`'s non-expense branch is sale's own method; `addon-sale` does not port it.
- `_sale_create_reinvoice_sale_line`'s search/cache, `_sale_get_invoice_price` and the sale line creation are ORM/sale behavior; only the batch split is ported.
- The `account.move` hooks (`_reverse_moves`, `button_draft`, `unlink`) are not ported as hooks; they share the ported reset plan and the caller performs the move operation.
- `_do_approve` creates the analytic account (`account.analytic.account.create`) from `sale.order._prepare_analytic_account_data` (addon-sale) and writes the distribution; only its decision and distribution value are ported.
- The wizard's attachment copy/create and message post, and the web client's OWL component, record update and field registry are not ported.
- Record fields, their domains, views, security, assets, data XML and translations are out of scope. The tooltip returns Odoo's English msgid; action and error messages are the caller's.
- `ir.attachment` read groups, `_search` queries and `_read_group` counts are inputs to the ported functions.