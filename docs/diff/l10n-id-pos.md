# Indonesia Point of Sale localization behavior

`packages/addon-l10n-id-pos` ports the pure part of Odoo 20's `l10n_id_pos`,
the Point of Sale bridge to the Indonesian QRIS payment flow. The public entry
point is `packages/addon-l10n-id-pos/index.ts`; the modules under `lib/` stay
private.

The addon itself defines no POS tax or receipt layout: it extends the QRIS
transaction model, verifies a payment method's QRIS status and patches three
PoS client methods around the QR popup. Only those decisions are ported. The
`l10n_id` and `point_of_sale` dependencies are not ported on main, so no
cross-addon behavior is claimed: the QRIS transaction aggregate, the QR reuse
window, the QRIS HTTP request and the ORM record live in the ledger as gaps
(part of `l10n_id` is ported by the separate `addon-l10n-id` work, not merged
here).

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's behavior; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `l10n_id.qris.transaction._get_supported_models` | `l10n_id_pos/models/qris_transaction.py:7-8` | `idPosQrisSupportedModels` | **Ported, verified**: `pos.order` is appended after the caller's base list (Odoo's is `['account.move']`); the base list is not mutated. The base list is passed in because `l10n_id` is not ported. |
| `l10n_id.qris.transaction._get_record` | `l10n_id_pos/models/qris_transaction.py:10-15` | `idPosQrisRecordDomain` | **Ported for the decision**: `pos.order` resolves through `[('uuid', '=', model_id)]`, every other model delegates to `super()` (represented by `null`). The ORM `search`, the recordset and `super()`'s `browse(int(model_id)).exists()` for `account.move` are gaps. |
| `l10n_id.qris.transaction._constraint_model` (inherited) | `l10n_id/models/qris_transaction.py:30-34` | `idPosQrisSupportedModels` | **Gap**: the supported-model list is available, but the `ValidationError` raise and its translated message belong to the unported `l10n_id` constraint. |
| `pos.payment.method.l10n_id_verify_qris_status` | `l10n_id_pos/models/pos_payment_method.py:9-21` | `isQrisVerificationNeeded`, `verifyQrisPaymentStatus` | **Ported, verified** for the guard (other payment type, other QR method, unset QR method, QRIS), a paid aggregate, an unpaid aggregate and a missing transaction. The method returns `{ kind: 'skipped' }` where Odoo returns True, the Odoo message where it raises `UserError`, and the aggregate's `paid` flag otherwise. The ORM lookup and the RPC stay in the caller; the lookup callback only runs after the guard, as in Odoo. |
| `pos.order.l10n_id_qris_transaction_ids` | `l10n_id_pos/models/pos_order.py:8-10` | `POS_ORDER_QRIS_LINK_FIELD` | **Ported as metadata** (many2many to `l10n_id.qris.transaction`, `account.group_account_invoice` group). The ORM field, relation table and ACL are gaps. |
| `PosPayment.getQrPopupProps` | `static/src/app/models/pos_payment.js:5-19` | `posQrPopupProps` | **Ported, verified**: base props are kept, `payment_method_id.id` and `pos_order_id.uuid` are merged into the existing `paymentMethod` and `order` objects and win over same-named values; a falsy base object spreads as empty. The Owl model and its getters are not ported. |
| `PosStore.getQRCodeValueContext` | `static/src/app/services/pos_store.js:5-11` | `posQrisContext` | **Ported, verified**: the base context plus `qris_model: 'pos.order'` and `qris_model_id: order.uuid`, added last so they win. The service patch and the RPC call are gaps. |
| `QRPopup.confirm` pre-check | `static/src/app/components/popups/qr_code_popup.js:23-30` | `qrisConfirmRequest` | **Ported, verified**: a missing (or 0) payment method id or a missing (or empty) order uuid is blocked with the Verification Error dialog; otherwise the RPC arguments are returned. |
| `QRPopup.confirm` outcome | `static/src/app/components/popups/qr_code_popup.js:35-59` | `qrisConfirmOutcome` | **Ported, verified**: a thrown RPC shows Failure, a falsy result (JavaScript truthiness) shows Payment Status Update, a truthy result proceeds. The dialog service, RPC and button disabling are gaps. |
| `QRPopup.setButtonsDisabled` | `static/src/app/components/popups/qr_code_popup.js:62-66` | - | **Out of scope**: DOM manipulation. |
| `qrPopupProps` Owl schema extension | `static/src/app/components/popups/qr_code_popup.js:11-14` | - | **Out of scope**: Owl props validation; the shapes it allows are typed in `lib/qr-popup.ts`. |
| `res.partner.bank._get_qr_vals` QRIS branch (the raw QRIS payload) | `l10n_id/models/res_bank.py:62-118` | - | **Gap**: belongs to the unported `l10n_id`; `test_qris_qr_code_value`'s payload assertion is not reproducible from this addon. Only the context it receives is ported. |
| QR reuse window and transaction creation | `l10n_id/models/res_bank.py:73-108` | - | **Gap**: `l10n_id` behavior (exercised by the `test_only_call_api_call_once` and `test_qris_change_amount` tours). It is ported by the separate `addon-l10n-id` work, not merged here. |
| QRIS HTTP request and status fetch | `l10n_id/models/res_bank.py:13-28, 135-145` | - | **Gap**: external API calls in `l10n_id`. |
| Tours and i18n | `static/tests/test_pos_qris_payment.tour.js`, `i18n/` | - | **Out of scope**: browser tours, assets and translations. |

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-id-pos/tests/`:

- The supported-model list gains `pos.order` and keeps the base order
  (`test_qris_transaction_allow_pos_order`).
- The `pos.order` record lookup is a uuid domain, while other models delegate
  (`test_qris_link_with_pos_order`).
- The QR context names `pos.order` and the order uuid
  (`test_qris_qr_code_value`).
- The verification guard short-circuits to True, the missing-transaction
  message, and both paid results.
- The popup props merge and id precedence.
- The three confirm dialogs and the proceed decision
  (`test_tour_qris_payment_fail`, `test_tour_qris_payment_success`).

Unknown or not implemented:

- ORM fields, relation tables, ACLs, recordset iteration and the
  `ValidationError`/`UserError` raises.
- The QRIS API contract, transaction aggregates, reuse window and the QR
  payload returned to the client.
- The PoS Owl components, service patches, dialogs, RPC transport, button
  disabling and the customer display serialization that motivates the id-only
  props.
- Translations: English source strings are returned, untranslated.

Evidence:
`odoo-old/addons/l10n_id_pos/models/pos_order.py`,
`models/pos_payment_method.py`, `models/qris_transaction.py`,
`static/src/app/models/pos_payment.js`,
`static/src/app/services/pos_store.js`,
`static/src/app/components/popups/qr_code_popup.js`,
`tests/test_qris_pos.py`,
`odoo-old/addons/l10n_id/models/qris_transaction.py`,
`odoo-old/addons/l10n_id/models/res_bank.py`, and the tests under
`packages/addon-l10n-id-pos/tests/`.
