# Indonesia localization behavior

`packages/addon-l10n-id` ports the pure, DB-free behavior of Odoo 20's
`l10n_id` addon. The public entry point is `packages/addon-l10n-id/index.ts`;
the implementation (`lib/`) stays private. The package imports only
`@odoo/pkg-tax` (the canonical tax-totals summary types), so no addon tier is
declared for it; the merged `addon-l10n-vn`, `addon-l10n-us`, `addon-l10n-cn`
and `addon-l10n-uk` packages are likewise absent from `ADDON_TIERS`.

The reference path is `odoo-old/addons/l10n_id` only. The task's generic list of
localization concerns includes NPWP/NIK validation, partner country helpers and
e-Faktur export; **none of them exists in `l10n_id`** (they live in
`l10n_id_efaktur_coretax`, a separate addon outside this reference path), and
`l10n_id` ships no tax-report XML. Those areas are therefore not claimed here.

## Chart template data

`lib/bundle.json` is the generated deployment bundle, typed by `lib/bundle.ts`
and produced by `generate/bundle.ts` from the pinned CSVs. Counts are pinned by
the generator and by `tests/bundle.test.ts`.

| Odoo 20 source | Records | Rewrite representation |
| --- | --- | --- |
| `data/template/account.account-id.csv` | 200 accounts (EN + `id` names/descriptions, codes, type, reconcile, non-trade, depreciation model, default taxes) | `ID_ACCOUNTS` |
| `data/template/account.tax.group-id.csv` | 7 groups, all with `country_id base.id` | `ID_TAX_GROUPS` |
| `data/template/account.tax-id.csv` | 21 taxes (18 percent + 3 group), 72 repartition lines, 19 fiscal-position links, 6 child links, 5 original-tax links | `ID_TAXES` |
| `data/template/account.fiscal.position-id.csv` | 3 fiscal positions | `ID_FISCAL_POSITIONS` |
| `data/template/account.depreciation.model-id.csv` | 6 depreciation models | `ID_DEPRECIATION_MODELS` |

Odoo defaults are resolved where the bundle records a value: `active=True`,
`is_base_affected=True`, `amount_type='percent'`, repartition
`factor_percent=100`, fiscal-position `auto_apply=False`. The CSV quirk
`l10n_id_11210020` with code `21100013` is kept verbatim and pinned by a test.
Every xmlid the data points at is checked to exist in the bundle.

Mapping the defaults to storage is loader work and out of scope, but the
pinned schema shows where they would land: the `res.company` account defaults
are columns of the `CompanyAccount` sidecar, except
`account_bills_to_receive_id`/`account_billed_not_received_id`
(`CompanyPurchase`) and `account_invoices_to_issue_id`/
`account_invoiced_not_delivered_id` (`CompanySale`).
`deferred_expense_account_id` and `deferred_revenue_account_id` have no column
anywhere in the pinned schema and stay unappliable.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases are
checked against the Odoo method's behavior in `packages/addon-l10n-id/tests/`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_id_template_data` | `models/template_id.py:9-13` | `idChartTemplateDefaults().codeDigits` | **Ported, verified**: `'8'`. |
| `_get_id_res_company` | `models/template_id.py:15-46` | `idChartTemplateDefaults().company` | **Ported** as pure defaults (26 fields). Applying them to `res.company` is ORM loading, out of scope. |
| `_get_id_account_account` | `models/template_id.py:48-71` | `idChartTemplateDefaults().accounts` | **Ported** as pure defaults (17 accounts × 2 fields). |
| `_get_id_account_journal` | `models/template_id.py:73-82` | `idChartTemplateDefaults().journals` | **Ported** as pure defaults. |
| `_get_id_account_cash_rounding` | `models/template_id.py:84-95` | `idChartTemplateDefaults().cashRounding` | **Ported** as pure defaults; `company_id` is the `company` marker the caller resolves. |
| `_compute_tax_totals` | `models/account_move.py:107-153` | `adjustIdTaxTotals` | **Ported** display adjustment: 11/12 base and " (on DPP)" for the non-luxury group from 2025-01-01, VAT-collector base hidden, `sameTaxBase` cleared only by the base change. The `super()` computation is `addon-account`/`pkg-tax` work; Odoo mutates in place, the port returns a copy. |
| `_generate_qr_code` | `models/account_move.py:10-18` | `idQrisInvoiceContext` | **Partial**: the context builder is ported; QR generation, image rendering and `silent_errors` are gaps. |
| `_l10n_id_cron_update_payment_status` / `action_l10n_id_update_payment_status` | `models/account_move.py:20-46` | `idQrisUnpaidInvoiceDomain` | **Partial**: the domain is ported; `search`/`filtered_domain`, the cron record and the server action are out of scope. |
| `_l10n_id_update_payment_status` | `models/account_move.py:48-51` | `idQrisAggregateStatuses` + `idQrisProcessInvoices` | **Partial**: the status-to-plan pipeline is ported; payment registration is a gap. |
| `_l10n_id_get_qris_qr_statuses` | `models/account_move.py:53-73` | `idQrisAggregateStatuses` per invoice | **Ported** as a per-invoice fold; the recordset loop is the caller's. |
| `_l10n_id_process_invoices` | `models/account_move.py:75-105` | `idQrisProcessInvoices`, `idQrisPaidMessage` | **Partial**: paid-invoice selection and note bodies are ported; `_message_log_batch` and `account.payment.register` are gaps. |
| `l10n_id.qris.transaction._get_supported_models` | `models/qris_transaction.py:27-28` | `ID_QRIS_SUPPORTED_MODELS`, `idQrisModelSupported` | **Ported, verified**: only `account.move`. |
| `_constraint_model` | `models/qris_transaction.py:30-34` | `idQrisUnsupportedModelMessage` | **Partial**: the message is ported; the ORM constraint trigger is out of scope. |
| `_get_record` | `models/qris_transaction.py:36-42` | — | **Gap**: `browse(int(model_id)).exists()` is ORM work; the model check is covered by `idQrisModelSupported`. |
| `_get_latest_transaction` | `models/qris_transaction.py:44-47` | `idQrisLatestTransaction` | **Ported**: order desc, limit 1; ties keep the first input row (database order unspecified). |
| `_l10n_id_get_qris_qr_statuses` | `models/qris_transaction.py:49-74` | `idQrisAggregateStatuses` | **Ported, verified**: ascending creation order, first paid status stops the loop, unpaid statuses collected otherwise. The API call is injected. |
| `_gc_remove_pointless_qris_transactions` | `models/qris_transaction.py:76-83` | `idQrisGcTimeLimit`, `idQrisIsGarbageCollectable` | **Partial**: the 2100 s cutoff and predicate are ported; `search`/`unlink` are out of scope. |
| `res.partner.bank._get_available_qr_methods` | `models/res_bank.py:34-39` | `idQrMethodEntries` | **Ported, verified**: appends `('id_qr', 'QRIS', 40)`. |
| `_get_error_messages_for_qr` | `models/res_bank.py:41-52` | `idQrErrorMessage` | **Ported, verified**: country, then currency, then credentials, in Odoo order. Non-ID methods return null (the base module's dispatch is not modelled). |
| `_check_for_qr_code_errors` | `models/res_bank.py:54-60` | `checkIdQrCode` | **Ported** for the ID branch (zero/unset amount); the base checks are not modelled. |
| `_get_qr_vals` | `models/res_bank.py:62-119` | `idQrisReusableContent`, `idQrisCreateInvoiceParams`, `idQrisCreateInvoiceOutcome` | **Partial**: reuse, request parameters and response mapping are ported; the HTTP call, transaction create and invoice attach are gaps. |
| `_get_qr_code_generation_params` | `models/res_bank.py:121-133` | `idQrCodeGenerationParams` | **Ported** for the ID branch: `{}` unless `is_online_qr`, else the Odoo barcode parameters. |
| `_l10n_id_qris_fetch_status` | `models/res_bank.py:135-151` | `idQrisCheckStatusParams` | **Partial**: the request parameters (including the naive UTC datetime text) are ported; the HTTP call is a gap. |
| `_l10n_id_make_qris_request` | `models/res_bank.py:13-25` | `idQrisRequestUrl`, `QRIS_TIMEOUT_SECONDS` | **Partial**: the urljoin result and the 35 s timeout are ported; `requests.get`, `raise_for_status` and the two `ValidationError` messages are gaps. |
| `Portal.portal_my_invoice_detail` | `controllers/portal.py:8-13` | — | **Out of scope**: HTTP controller forcing `is_online_qr`. |
| `res.partner.bank` QRIS fields | `models/res_bank.py:31-32` | `IdQrErrorInput.hasApiKey`/`hasMerchantId` | **Gap**: the two Char fields store configuration; only their presence decision is ported. |
| `account.move.l10n_id_qris_transaction_ids` | `models/account_move.py:8` | `idQrisUnpaidInvoiceDomain` | **Gap**: the many2many field is storage; only the domain that reads it is ported. |
| Migrations 1.1/1.2/1.3 | `migrations/*/end-migrate_update_taxes.py` | — | **Out of scope**: ORM data migrations (reload, archive, tag removal). |
| Views, cron, security, demo | `views/`, `data/ir_cron.xml`, `security/`, `demo/` | — | **Out of scope**: UI, scheduler, access control and demo data. |

## Verified versus unknown

Verified by tests: the 200/7/21/3/6 bundle counts and cross-references; the
`11210020` code quirk; percent-tax repartition shape; group taxes without
repartition; the 12% non-luxury tax carrying `amount=11.0`; export/zero/exempt
grouping; archived ST1/PT1; the full chart-defaults mapping and its fail-closed
checks; the 11/12 DPP display (date boundary, VAT-collector hiding, non-sale
guard, immutability); the QRIS method entry, error precedence, amount check,
25-minute reuse window, generation parameters; URL joining, request parameters,
Jakarta-to-UTC conversion, success/failure response mapping; status aggregation
order and early stop; payment-note text; the GC cutoff; and the domain/context
builders.

Unknown or not implemented:

- ORM loading of the CSV template data, chart-template application, and the
  `res.company`/`account.account`/`account.journal`/`account.cash.rounding`
  writes.
- The HTTP side of QRIS (`requests.get`, timeout enforcement, error raising),
  transaction storage, invoice linkage and payment registration.
- QR image/barcode rendering and the portal controller.
- Translations: the English source strings are returned; the `id` translations
  are carried in the bundle but no translation runtime exists.
- Floating-point display of `base * 11 / 12` beyond the tested values (both
  sides use IEEE doubles, so they agree, but only tested values are pinned).
- Cron/action wiring, access groups, and the migration scripts.

Evidence: `odoo-old/addons/l10n_id/**` at commit 67611077d3ee (models, data, tests,
migrations), `packages/addon-l10n-id/lib/` and `packages/addon-l10n-id/tests/`.
