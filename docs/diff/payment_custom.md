# Payment Custom (payment_custom)

## Scope

Odoo 20 `payment_custom` provides a custom payment provider for flows that do
not integrate with an API (wire transfer and pay on invoice): it renders
provider-specific processing values, confirms or keeps transactions pending,
shows payment instructions and a QR code for wire transfer, and exposes a small
HTTP controller that records the incoming reference.

The rewrite adds `packages/addon-payment-custom`: one root entry point,
`packages/addon-payment-custom/index.ts`, with `lib/` private. Tests import
only that root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/payment_custom/`). Line numbers are that checkout's.

`addon-payment` (the base `payment` engine package) is not present in this
checkout, so this package has no workspace dependency on it. The Odoo manifest
depends on `payment`; this is recorded as a gap/integration point, not as
parity. The package is placed in addon tier 5 in
`.dependency-cruiser.cjs` (conservative, above the tier where a base payment
addon would sit) and introduces no import edges.

"Ported" means the pure decision/body is in `addon-payment-custom` and
unit-tested; it does not mean the ORM wiring, views, data, controllers, HTTP
stack or database behavior around it is ported.

## Method mapping

### `const.py`

| Odoo 20 symbol | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `DEFAULT_PAYMENT_METHOD_CODES` | `const.py:4` | `DEFAULT_PAYMENT_METHOD_CODES` | **Ported**: `{'pay_on_invoice', 'wire_transfer'}`. Evidence: `tests/provider.test.ts`. |
| `CUSTOM_STATE_DONE_KEY` | `const.py:7` | `CUSTOM_STATE_DONE_KEY` (`'confirmed'`) | **Ported**. Evidence: `tests/transaction.test.ts`. |
| `CustomController._process_url` / redirect target | `controllers/main.py:12,28` | `CUSTOM_PROCESS_URL`, `PAYMENT_STATUS_URL` | **Ported** as constants. Evidence: `tests/transaction.test.ts`. |
| hook modes `pay_on_invoice`, `wire_transfer` | `__init__.py:8-15` | `SETUP_CUSTOM_MODES`, `CUSTOM_MODES`, `CUSTOM_PROVIDER_CODE` | **Ported** as data. |

### `payment.provider` (`models/payment_provider.py`)

| Odoo 20 method/field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_custom_providers_setup` SQL constraint | `12-15` | `isCustomProviderSetupValid` | **Ported**: checks `custom_mode IS NULL OR (code = 'custom' AND custom_mode IS NOT NULL)`. Evidence: `tests/provider.test.ts`. |
| field declarations (`code`, `custom_mode`, `qr_code`, bank fields) | `17-42` | none | **Out of scope**: ORM field/storage metadata. |
| `_compute_partner_bank_id` | `46-49` | `computePartnerBankId` | **Ported** for the selection decision (first bank id). ORM dependency traversal (`company_id.partner_id.bank_ids[:1]`) is caller-supplied. Evidence: `tests/provider.test.ts`. |
| `copy_data` | `53-61` | `applyCopyDataValues` | **Ported**: wire-transfer copies force `is_live=True`; other modes return values unchanged. The `super().copy_data` call is the caller's. Evidence: `tests/provider.test.ts`. |
| `_get_default_payment_method_codes` | `63-68` | `getDefaultPaymentMethodCodes` | **Ported**: returns the addon default codes for `pay_on_invoice`/`wire_transfer`, else `null` to delegate to super. Evidence: `tests/provider.test.ts`. |
| `_get_custom_bank_account` | `72-80` | `getCustomBankAccountId` | **Ported** for the bank-selection decision (wire transfer only). Returning an empty ORM recordset is out of scope. Evidence: `tests/provider.test.ts`. |
| `_get_provider_domain` | `84-89` | `getProviderDomain` | **Ported**: ANDs `('custom_mode', '=', custom_mode)` when code is `custom` and a mode is given. Uses flat domain terms (no `Domain.AND` object). Evidence: `tests/provider.test.ts`. |
| `_get_removal_values` | `92-96` | `getRemovalValues` | **Ported**: nullifies `custom_mode`. Evidence: `tests/provider.test.ts`. |

### `payment.transaction` (`models/payment_transaction.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_specific_rendering_values` | `21-37` | `getSpecificRenderingValues` | **Ported**: returns `api_url`/`url_params.reference` for the custom process route. Evidence: `tests/transaction.test.ts`. |
| `_apply_updates` | `39-53` | `applyCustomUpdates` | **Ported** for the state decision: `pay_on_invoice` or payload containing `CUSTOM_STATE_DONE_KEY` => `done`, else `pending`. ORM `_set_done/_set_pending` and logging are out of scope. Evidence: `tests/transaction.test.ts`. |
| `_extract_amount_data` | `55-59` | `extractAmountData` | **Ported**: custom returns `null` (skip validation), others delegate. Evidence: `tests/transaction.test.ts`. |
| `_log_received_message` | `61-67` | `filterTransactionsForReceivedMessage` | **Ported** for the recordset filter (exclude `custom`). Actual logging is out of scope. Evidence: `tests/transaction.test.ts`. |
| `_get_sent_message` | `69-81` | `getSentMessage` | **Ported** as the English message template; translation (`env._`) is out of scope. Evidence: `tests/transaction.test.ts`. |
| `_get_status_message` | `83-92` | `getStatusMessage`, `isHtmlEmpty` | **Ported** for the finalize-message decision. `isHtmlEmpty` is a minimal markup/text emptiness check (not Odoo's lxml-based `odoo.tools.is_html_empty`); covers null/empty/whitespace and empty markup. `Markup` wrapping and translation are out of scope. Evidence: `tests/transaction.test.ts`. |
| `_requires_payment_instructions` | `94-99` | `requiresPaymentInstructions` | **Ported**: wire transfer => `true`, otherwise delegate. Evidence: `tests/transaction.test.ts`. |
| `_get_communication` | `101-118` | `getCommunication` | **Ported**: invoice payment reference, then sale order reference, then transaction reference. ORM relation traversal/`hasattr` checks are represented as explicit nullable inputs. Evidence: `tests/transaction.test.ts`. |
| `_get_custom_qr_code` | `120-131` | `canBuildCustomQrCode` | **Gap (partial)**: eligibility (QR enabled and bank account present) is ported. The actual QR payload/base64 generation via `res.partner.bank.build_qr_code_base64(amount, communication, None, currency_id, partner_id)` is ORM/account-localization behavior and is **out of scope**. Evidence: `tests/transaction.test.ts`. |

### `controllers/main.py`

| Odoo 20 behavior | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `custom_process_transaction` payload/route/redirect | `15-28` | `buildProcessingPayload`, `CUSTOM_PROCESS_URL`, `PAYMENT_STATUS_URL` | **Gap (partial)**: process URL, redirect URL and the recorded payload shape (`{reference}`) are ported. HTTP controller, auth/csrf, logging, `_search_by_reference`, `_record` and redirect response are **out of scope**. Evidence: `tests/transaction.test.ts`. |

### Hooks, data, views, assets

| Odoo 20 artifact | Source | Status and evidence |
| --- | --- | --- |
| `post_init_hook` / `uninstall_hook` | `__init__.py:8-15` | **Out of scope**: calls `setup_provider`/`reset_payment_provider` from base `payment`. The target modes are recorded as `SETUP_CUSTOM_MODES`. |
| `data/payment_method_data.xml`, `data/payment_provider_data.xml` | `data/` | **Out of scope**: module data records. |
| `views/*.xml`, `static/description/*`, `static/img/*` | `views/`, `static/` | **Out of scope**: UI/templates/assets. |
| `payment_form.js` (pay_on_invoice as pay-later) | `static/src/interactions/payment_form.js` | **Out of scope**: frontend interaction patch. Documented here for parity awareness. |
| `payment_status.js` (pending is final for custom) | `static/src/interactions/payment_status.js` | **Out of scope**: frontend interaction patch. Documented here for parity awareness. |

## Verification

Package-local checks (no repo-wide commands):

- `bun check` in `packages/addon-payment-custom`
- `bun test` in `packages/addon-payment-custom`

## Gaps / unknowns

- `addon-payment` base package is absent in this checkout; integration with the
  base payment engine is an explicit gap.
- QR code generation depends on `res.partner.bank.build_qr_code_base64` and
  account localization; only the eligibility decision is ported.
- Controller HTTP behavior, ORM transaction recording, hooks, data/views/assets
  and JS interaction patches are not ported.
- `isHtmlEmpty` is a minimal pure approximation of Odoo's `is_html_empty`
  (lxml). It is sufficient for the ported status-message decision but not a
  full HTML parser parity claim.
