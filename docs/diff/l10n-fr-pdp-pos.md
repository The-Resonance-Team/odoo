# France PDP POS e-reporting behavior

`packages/addon-l10n-fr-pdp-pos` ports the pure decisions of Odoo 20's
`l10n_fr_pdp_pos`, which extends `account.move` and `res.company` from
`l10n_fr_pdp` so POS invoices and POS session entries are reported in Flow 10.
The public entry point is `packages/addon-l10n-fr-pdp-pos/index.ts`; the
modules under `lib/` stay private. The functions take plain values (move type,
relation emptiness, many2one ids, a format string, an export-error thunk), so
no recordset, `sudo()` call or database is involved.

### Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are covered by the package tests against the Odoo method's decision table.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_l10n_fr_pdp_reports_pos_is_transaction_entry` | `l10n_fr_pdp_pos/models/account_move.py:7-8` | `reportsPosIsTransactionEntry` | **Ported, verified** for a customer invoice with a POS session, a reversal of a POS order, other move types and an empty session relation. Odoo's `sudo()` and recordset truthiness are plain values here. |
| `_l10n_fr_pdp_is_sale` | `l10n_fr_pdp_pos/models/account_move.py:10-11` | `isSaleForPos` | **Ported, verified** for both parent answers: the POS decision only extends the parent. The parent implementation (`is_sale_document(include_receipts=True)`, `l10n_fr_pdp/models/account_move.py:580-582`) is caller-supplied and belongs to `addon-l10n-fr-pdp`, not this addon. |
| `_l10n_fr_pdp_get_matched_transactions` | `l10n_fr_pdp_pos/models/account_move.py:13-16` | `suppressesMatchedTransactions` | **Ported** for the decision: `true` means Odoo returns `None` without calling `super()`; `false` means delegate. The parent reconciliation matching (`l10n_fr_pdp/models/account_move.py:567-578`) is out of scope. |
| `_need_ubl_cii_xml` | `l10n_fr_pdp_pos/models/account_move.py:18-24` | `needUblCiiXml` | **Ported, verified** for export errors, an empty error list, and that the export is not consulted when the parent does not need XML, the move has no POS orders, or the format is not `ubl_21_fr`. The EDI builder export, the XML content and the PDF fallback are out of scope. |
| `_l10n_fr_pdp_get_f10_moves_query` | `l10n_fr_pdp_pos/models/res_company.py:8-28` | `isPosEntryTransactionMove` | **Ported** for the WHERE clause of the POS SELECT (entry move, sale or refund session link, not reversed, posted). The SQL UNION composition, the `date_company_conditions` fragment and parameter binding are out of scope; `date_company_conditions` is an input of the parent query, not of the predicate. |
| `pos_session_ids`, `reversed_pos_order_id`, `pos_order_ids` fields | `l10n_fr_pdp_pos/models/account_move.py:8,20` | inputs | **Out of scope**: field storage from `point_of_sale`/`account`; the values are inputs of the ported functions. |
| `pos_session_sales_id`, `pos_session_refunds_id` columns | `l10n_fr_pdp_pos/models/res_company.py:20-22` | input | **Out of scope**: storage; the id values are inputs of `isPosEntryTransactionMove`. |
| `__manifest__.py`, `__init__.py`, `i18n/` | module files | none | **Out of scope**: module metadata, registration and translations. |
| `tests/test_pos_flow_lifecycle.py` | `l10n_fr_pdp_pos/tests/test_pos_flow_lifecycle.py` | none | **Out of scope**: integration on the full POS/account/PDP stack (session closing, payload XML, cron send, EDI PDF generation). Its assertions on `l10n_fr_pdp_flow_10_operation_type` = `sale`, `l10n_fr_pdp_flow_10_report_type` = `transaction`, `l10n_fr_pdp_status` = `pending` and the Flow 10 period are produced by `l10n_fr_pdp` computes, not by this addon, and are not reproduced here. |

### Verified versus unknown

Verified by `packages/addon-l10n-fr-pdp-pos/tests`: the transaction-entry
predicate for a session invoice, a reversed POS order, a refund, an entry,
another invoice type, an empty and an absent session relation; sale extension
in both directions; matched-transaction suppression; the UBL CII error branch
and its laziness; and the Flow 10 POS-entry predicate for sale, refund,
reversal, draft, unlinked and non-entry moves.

Unknown or not built:

- ORM recordsets, `sudo()`, stored fields, compute dependencies and the
  `l10n_fr_pdp` status/operation-type/report-type computes.
- The parent `l10n_fr_pdp` package is not present in this worktree, so base
  sale detection and payment matching are not claimed; the caller supplies
  both decisions.
- SQL execution: the UNION with the parent query, `date_company_conditions`,
  parameter binding and the company/date filtering.
- The `ubl_21_fr` EDI builder, generated XML, and the invoice PDF fallback.
- POS session/order creation, the e-reporting payload values and the send
  cron.

Evidence: `odoo-old/addons/l10n_fr_pdp_pos/models/account_move.py`,
`odoo-old/addons/l10n_fr_pdp_pos/models/res_company.py`,
`odoo-old/addons/l10n_fr_pdp_pos/tests/test_pos_flow_lifecycle.py`,
`odoo-old/addons/l10n_fr_pdp/models/account_move.py` (parent semantics, Odoo
20 @ 67611077d3ee) and the tests under
`packages/addon-l10n-fr-pdp-pos/tests`.
