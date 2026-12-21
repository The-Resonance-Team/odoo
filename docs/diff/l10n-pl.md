# Poland localization behavior

`packages/addon-l10n-pl` ports the pure, DB-free behavior of Odoo 20's
`l10n_pl` addon at commit 67611077d3ee (the same pinned source as the Vietnam
port). The public entry point is `packages/addon-l10n-pl/index.ts`; every
module in `lib/` is private. Data files that Odoo loads through the ORM are
carried as generated JSON (`lib/bundle.json`, `lib/report-bundle.json`) with a
typed surface, not as database rows: this package claims no storage, HTTP or
endpoint behavior.

## Chart and tax bundle

`lib/bundle.json`, typed by `lib/bundle.ts`, transcribes the chart template
CSVs:

| Odoo 20 file | Records | Rewrite representation |
| --- | --- | --- |
| `data/template/account.account-pl.csv` | 239 rows, 238 distinct xmlids | `PL_ACCOUNTS` (name en/pl, code, account type, tag xmlids, reconcile, non-trade) |
| `data/template/account.tax.group-pl.csv` | 4 | `PL_TAX_GROUPS` |
| `data/template/account.tax-pl.csv` | 29 taxes, 128 repartition lines | `PL_TAXES` |
| `data/account.account.tag.csv` | 9 | `PL_TAGS` |
| `data/template/account.fiscal.position-pl.csv` | 4 | `PL_FISCAL_POSITIONS` |

`chart01000200` is listed twice in the account CSV; the bundle keeps the later
row, matching Odoo's CSV loader, which updates the existing xmlid in place.
Tax repartition `tagNames` are names, not xmlids: the chart loader resolves
them through `_get_tag_mapper` (`account/models/chart_template.py:1286-1350`),
so `Gold` matches the tag named Gold and `K_19` matches a tag created by a tax
report expression. `PL_TAX_TAG_NAMES` is the sorted union of the names the tax
CSV references.

## Chart template defaults

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_pl_template_data` | `models/template_pl.py:10-13` | `plChartTemplateDefaults().codeDigits` | **Ported**: `'8'`. |
| `_get_pl_res_company` | `models/template_pl.py:16-37` | `plChartTemplateDefaults().company` | **Ported**: all 16 field values as Prisma `CompanyAccount` field names; the company-id key is the caller's. |
| `_get_pl_account_account` | `models/template_pl.py:39-44` | `plChartTemplateDefaults().accounts` | **Ported**: `chart33000400` stock expense/variation accounts. |
| `try_loading` / demo company | `demo/demo_company.xml` | none | **Out of scope**: chart loading writes rows. |

Every referenced account and country is checked against the bundle: a
missing target throws `PlTemplateError` with code
`unknown_template_default_target` instead of returning a dangling default.

## Tax report structure

`lib/report-bundle.json`, typed by `lib/report.ts` as `PL_TAX_REPORT`,
transcribes `data/account_tax_report_data.xml`:

| XML records | Count | Rewrite representation |
| --- | --- | --- |
| `account.report` | 1 | header (name en/pl, country ref, root report ref, filters, allow foreign VAT, availability) |
| `account.report.column` | 1 | `columns` (name, expression label, figure type, sequence) |
| `account.report.line` | 47 | `lines` (code, name, hierarchy level, parent, sequence, foldability, aggregation formula) |
| `account.report.expression` | 50 | `expressions` per line (label, engine, verbatim formula, subformula, date scope, carryover target, references) |

The XML sets no sequence: recorded values are Odoo's XML-loader
`auto_sequence` counter (report 10, column 20, lines 30-490). Foldability is
`_compute_foldability`'s result (`account_report.py:490-502`). Each
expression records its verbatim formula and what it reads: 42 tax tag names
for the `tax_tags` expressions, 10 report line codes for the `aggregation`
expressions, and no account code prefixes. Six lines carry an
`aggregation_formula` shortcut (one is `eval="False"` and recorded as null);
Odoo's inverse creates an extra `balance` expression from each at load time
(`account_report.py:583-585`), so those are not duplicated in `expressions`.

The report sets only name, root report, country, `allow_foreign_vat` and
availability. `filter_multi_company = tax_units` and
`default_opening_date_filter = previous_return_period` are inherited from
`account.generic_tax_report` (`account/data/account_reports_data.xml:6-11`),
and the remaining booleans are the field defaults; the header records the
resolved values.

## account.move taxable supply date

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_show_taxable_supply_date` | `models/account_move.py:21-25` | `showTaxableSupplyDate` | **Ported**: PL non-entry moves show the field when draft or dated; the base value is an input. |
| `_compute_taxable_supply_date_placeholder` | `models/account_move.py:27-30` | `taxableSupplyDatePlaceholder` | **Ported**: `Invoice Date` for PL. The English source string is returned; translation is not modelled. |
| `_get_accounting_date_source` | `models/account_move.py:32-33` | `accountingDateSource` | **Ported**: taxable date wins on PL moves, else the base source. |
| `_get_invoice_currency_rate_date` | `models/account_move.py:35-36` | `invoiceCurrencyRateDate` | **Ported**, same preference. |
| `_get_default_currency_rate_date` | `models/account_move.py:38-39` | `defaultCurrencyRateDate` | **Ported**, same preference. |
| `l10n_pl_vat_b_spv`, `_b_spv_dostawa`, `_b_mpv_prowizja` | `models/account_move.py:7-19` | none | **Out of scope**: plain boolean storage for the VAT declaration; no decision of their own. |

The base methods (`addons/account/models/account_move.py:901-903`,
`:1145-1150`, `:1164-1170`) are addon-account behavior and are passed in as
inputs, not reimplemented. The lock-date and currency-rate tests
(`tests/test_taxable_supply_date_with_lock_dates.py`) exercise that base
posting machinery plus this override; only the override is ported here.

## Bank account verification and payment checks

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `account.payment._payment_need_check` | `models/account_payment.py:23-33` | `paymentNeedsCheck` | **Ported**: PL partner, outbound, any amount >= 15000 at the currency rounding, PLN. |
| `_compute_l10n_pl_verification_id` | `models/account_payment.py:35-70` | `partnerBankForPayment` | **Gap**: the bank pick is ported; the per-payment grouping, search and stored m2m write need recordsets and a database. |
| `account.payment.register._batch_need_check` | `wizard/account_payment_register.py:49-63` | `batchNeedsCheck` | **Ported**: partner, payment type, move amounts and currency are inputs; the move/partner record resolution is not modelled. |
| `_get_partner_bank_from_batch` | `wizard/account_payment_register.py:95-99` | `partnerBankForPayment` | **Ported**. |
| `_compute_l10n_pl_bank_verification`, `_update_payment_vals`, `_create_payment_vals_from_*` | `wizard/account_payment_register.py:19-47`, `:66-93` | none | **Gap**: recordset aggregation, sudo writes and payment-value assembly. |
| `verification_status` selection | `models/bank_account_verification.py:20-44` | `PL_VERIFICATION_STATUSES` | **Ported** as data with labels and help text. |
| `_compute_verification_date` | `models/bank_account_verification.py:96-99` | `verificationDate` | **Ported**: UTC date of the timestamp. |
| `_compute_partner_bank_account_number` | `models/bank_account_verification.py:101-106` | `storedPartnerBankAccountNumber` | **Ported**: write-once value. |
| `_compute_partner_vat` | `models/bank_account_verification.py:108-112` | `storedPartnerVat` | **Ported**: write-once value. |
| `_l10n_pl_get_verification` | `models/bank_account_verification.py:114-262` | `verificationEndpoints`, `parseVerificationResponse`, `entryStatusForBank`, `creationValues`, `planVerificationWrites` | **Gap** for the search/create/write orchestration; its pure decision steps are **Ported**. |
| `_make_request` | `models/bank_account_verification.py:264-281` | none | **Out of scope**: HTTP request. |
| `_handle_response` | `models/bank_account_verification.py:283-292` | `handleVerificationResponse` | **Ported**: 200 returns the body, any other status throws (a plain Error carrying the code instead of `requests.HTTPError`). |
| `_get_creation_vals` | `models/bank_account_verification.py:294-326` | `creationValues` | **Ported**, including the exclusive bank/partner lists; `now` is a parameter so the function stays pure. |
| `_get_partner_from_identifier` | `models/bank_account_verification.py:328-330` | `vatIdentifierCandidates` | **Ported** as the candidate list; the `search(..., limit=1)` that picks a partner needs a database. |
| `_gc_bank_account_verification` | `models/bank_account_verification.py:67-94` | none | **Out of scope**: SQL autovacuum. |
| `_verification_index` unique index | `models/bank_account_verification.py:64` | none | **Out of scope**: database constraint. |

The response parser converts the API's Europe/Warsaw wall time to UTC
(`warsawWallTimeToUtc`), maps WL-113/WL-115 to `not_found_partner` and other
error codes to `error`, turns an empty subject into `invalid`, and matches
each bank account after the two-step `pl`/`PL` prefix removal. The merge
plan keeps Odoo's failed-status list verbatim, including the
`partner_not_found` typo: the real `not_found_partner` value never matches
it, so such a verification is kept instead of retried, exactly as in Odoo.
Odoo only catches `KeyError` and `JSONDecodeError` (`:234-237`); a malformed
date or a missing entries list escapes there, while this port reports every
malformed payload as `ok: false` with a reason and keeps every normal status
unchanged.

## Master data

| Odoo 20 model | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `product.template.l10n_pl_vat_gtu` selection | `models/product.py:7-25` | `PL_GTU_CODES` | **Ported** as data (13 codes and labels). |
| `l10n_pl.l10n_pl_tax_office._compute_display_name` | `models/l10n_pl_tax_office.py:19-21` | `taxOfficeDisplayName` | **Ported**: `"code name"`. |
| `_order = 'code'` and unique code | `models/l10n_pl_tax_office.py:8`, `:13-16` | none | **Out of scope**: ordering and constraint are database behavior. |
| `l10n_pl.l10n_pl_tax_office` data | `data/l10n_pl.l10n_pl_tax_office.csv` (1400+ rows) | none | **Out of scope**: reference data for a table; only the display name has behavior. |
| `res.partner.l10n_pl_links_with_customer` | `models/res_partner.py:11-14` | none | **Out of scope**: boolean storage for the JPK. |
| `res.company.l10n_pl_reports_tax_office_id` | `models/res_company.py:7` | none | **Out of scope**: m2o storage. |
| `res.config.settings.l10n_pl_reports_tax_office_id` | `models/res_config_settings.py:10` | none | **Out of scope**: related settings field. |

## NIP / REGON / PESEL validation

**Not applicable to this addon.** `l10n_pl` contains no NIP, REGON or PESEL
validator (no occurrence in any of its Python files), so there is nothing to
port. Odoo 20 validates Polish VAT through python-stdnum's `pl.vat` module
when no localization-specific check exists
(`odoo/addons/base/models/res_partner.py:1509-1512`), and it has no REGON or
PESEL validator at all. The NIP is only used as an opaque identifier by the
bank verification API.

## Export decisions

There is no export code in `l10n_pl` (no JPK or XML export module; the
manifest loads only data, views, a wizard and security files), so no export
decision is ported. The only export-shaped data are the VAT declaration tags
carried by the bundle and the tax report.

## Out of scope resources

Views (`views/`), security (`security/ir.access.csv`), translations
(`i18n/`), demo data, the migration scripts (`migrations/2.1`,
`migrations/9.0.2.0`) and the manifest's ORM loading are not ported. The two
migrations are database scripts; the views and access rules belong to the
UI/authorization layer.

## Registration and verification

- The package is registered as a Bun workspace (`packages/*`) and appears in
  `bun.lock`.
- The repo has no root `tsconfig.json` with project references; each package
  owns its `tsconfig.json` (this one includes `index.ts`, `lib/**/*.ts`,
  `tests/**/*.ts`).
- No `.dependency-cruiser.cjs` addon tier is declared: no `l10n_*` addon is
  listed in `ADDON_TIERS` (`addon-l10n-vn`, `-cn`, `-uk` and `-us` included),
  and this package imports only `@odoo/pkg-currency`, so the shared/consumer
  layering rules already cover it. Declared tier: none.
- `bun check` (typecheck) and `bun test` pass in the package; 77 tests across
  9 files.

## Evidence

Odoo source: `odoo-old/addons/l10n_pl` (models, data, wizard, tests) at
commit 67611077d3ee, `odoo-old/addons/account/models/chart_template.py`,
`account_report.py`, `account_move.py`,
`odoo-old/addons/account/data/account_reports_data.xml` and
`odoo-old/odoo/addons/base/models/res_partner.py`.

Rewrite tests: `packages/addon-l10n-pl/tests/*.test.ts` (`bundle`,
`template-defaults`, `report`, `account-move`, `payment-check`,
`verification-response`, `verification-plan`, `gtu`, `tax-office`).
