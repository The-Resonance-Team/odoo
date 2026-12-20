# Sweden localization behavior

`packages/addon-l10n-se` ports the pure, database-free behavior of Odoo 20's
`l10n_se` addon. The public entry point is `packages/addon-l10n-se/index.ts`;
implementation stays private under `lib/` and the generated deployment data in
`lib/bundle.json` and `lib/report-bundle.json`.

This package has no loader and writes no database rows: the addon's ORM
loading, views, demo data, translations and migration are out of scope (see
the bottom table). It carries the chart data as a typed bundle for auditability
and ports the decisions Odoo makes in Python.

## OCR payment references

Source: `odoo-old/addons/l10n_se/models/account_move.py`,
`account_journal.py` and `res_partner.py` (Odoo 20 @ 67611077d3ee).
The Luhn primitives follow python-stdnum's `luhn` module, which Odoo imports
as `from stdnum import luhn`.

### Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked in `packages/addon-l10n-se/tests/ocr.test.ts`; "Unknown" means no
evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `luhn.checksum` | python-stdnum `luhn.py` | `luhnChecksum` | **Ported, verified** on the classic `79927398713` vector, a payload and an invalid number. Only ASCII digits are accepted; Python `int()` also accepts every Unicode decimal digit, and a non-digit throws here where Python raises `ValueError`. |
| `luhn.calc_check_digit` | python-stdnum `luhn.py` | `luhnCheckDigit` | **Ported, verified**: checksums `reference + '0'` so the appended digit lands on the right doubling parity (`'1234567'` → `'4'`, `'7992739871'` → `'3'`). |
| `luhn.validate` | python-stdnum `luhn.py` | `isValidLuhn` | **Ported, verified** for a valid number, a wrong check digit, empty, null and non-digit input. Odoo catches every exception from `validate`, so those cases are invalid rather than errors. |
| `_get_invoice_reference_se_ocr2` | `account_move.py:12-14` | `seOcr2` | **Ported, verified** (`'1234567'` → `'12345674'`, `'42'` → `'422'`). |
| `_get_invoice_reference_se_ocr3` | `account_move.py:16-19` | `seOcr3` | **Ported, verified** (`'1234567'` → `'123456790'`; length 9 takes the first digit of `11`). |
| `_get_invoice_reference_se_ocr4` | `account_move.py:21-30` | `seOcr4` | **Ported, verified** for padding to 6 and 8, the default length and the too-long case. Odoo raises `UserError`; this returns `SeOcrError` code `ocr_reference_too_long` with the same message text, and the caller re-raises. |
| `_get_invoice_reference_se_ocr{2,3,4}_invoice` | `account_move.py:33-43` | `seOcrReferenceForInvoice` | **Ported, verified** for a number and a bigint id. |
| `_get_invoice_reference_se_ocr{2,3,4}_partner` | `account_move.py:45-55` | `seOcrReferenceForPartner`, `seOcrPartnerSource` | **Ported, verified** for a decimal ref, a non-decimal ref, an empty ref and a null ref; non-decimal falls back to the partner id. `isDecimalText` mirrors Python `str.isdecimal` (Unicode decimal digits). |
| `_get_invoice_computed_reference` dispatch | `account_move.py:4553-4559` | `seOcrReference` | **Ported** for the three SE models and a non-SE model (returns the reference unchanged; the base account models are the caller's). |
| `invoice_reference_model` selection | `account_journal.py:11-18` | `SE_OCR_REFERENCE_MODELS` | **Ported** as the three value/label pairs in Odoo order. |
| `l10n_se_invoice_ocr_length` default | `account_journal.py:19` | `SE_OCR_DEFAULT_LENGTH` | **Ported**: 6. |
| `_check_l10n_se_invoice_ocr_length` | `account_journal.py:21-25` | `checkSeOcrLength` | **Ported, verified** below 6 and at 6/12. Returns Odoo's `ValidationError` message; the ORM constraint trigger is not ported. |
| `_onchange_partner_id` (SE branch) | `account_move.py:57-62` | `seVendorPaymentReferenceOnchange` | **Ported, verified** for a vendor bill, a customer invoice, a missing partner and an empty default. Returns the value to set or null; `super()`'s base onchange stays in the caller. |
| `_l10n_se_check_payment_reference` | `account_move.py:64-77` | `checkSeVendorPaymentReference` | **Ported, verified** for every guard (reference or posted, partner present, vendor bill, partner OCR flag, SE country) and for valid, invalid, empty-posted and non-digit references. Returns the `ValidationError` message or null. `country_code` is an input: Odoo reads the company fiscal country, not the partner country (`account_move.py:338`). |
| `onchange_l10n_se_default_vendor_payment_ref` | `res_partner.py:14-21` | `seVendorDefaultReferenceWarning` | **Ported, verified** for invalid, valid, OCR check off and empty. Odoo compares only against `''`, so an unset null enters the check too; the function mirrors that. Returns the warning payload instead of displaying it. |

Known unknowns: multi-record constraint loops (the caller loops and raises),
the ORM field/compute wiring, the onchange display plumbing, and non-ASCII
digits through the Luhn primitives.

## Organization number

`computeSeOrgNumber` ports `res.company._compute_org_number`
(`res_company.py:13-22`, depends on `vat`): only a company whose
`account_fiscal_country_id.code` is `SE` and that has a VAT computes a value.
Odoo strips every non-digit, drops the two VAT check digits and inserts `-`
after the sixth digit, so `SE810354746201` becomes `810354-7462`; anything else
gives `''`. Slicing happens after the strip, so Unicode decimal digits survive
exactly as under Python's `\D` (verified in
`packages/addon-l10n-se/tests/org-number.test.ts`).

`isSeFiscalCountry` is the shared country helper: both Odoo call sites
(`res_company.py:16` and `account_move.py:72`, where `country_code` is related
to the company fiscal country at `account_move.py:338`) test the exact string
`'SE'`.

## Chart and tax data bundle

`packages/addon-l10n-se` carries the l10n_se chart data as generated data:
`lib/bundle.json`, typed by `lib/bundle.ts`. One-off generators under
`generate/` read the pinned Odoo sources and assert every count; nothing reads
`odoo-old` at runtime.

| Odoo data | Rows | Rewrite representation |
| --- | --- | --- |
| `account.account-se.csv` | 332 accounts | `SE_ACCOUNTS.se` |
| `account.account-se_K2.csv` | 856 accounts | `SE_ACCOUNTS.se_K2` |
| `account.account-se_K3.csv` | 26 accounts | `SE_ACCOUNTS.se_K3` |
| `account.account.tag.csv` | 41 account tags | `SE_ACCOUNT_TAGS` |
| `account.tax.group-se.csv` | 4 groups | `SE_TAX_GROUPS` (country SE, POS letters A-D) |
| `account.fiscal.position-se.csv` | 4 positions, 16 account mappings | `SE_FISCAL_POSITIONS` |
| `account.tax-se.csv` | 35 taxes, 176 repartition lines, 150 tag names, 47 fiscal-position links, 24 original-tax links | `SE_TAXES` |

The bundle is data only. Creating account, tax, tag, group or fiscal-position
rows is the database loader's job and is out of scope here, so the chart is
NOT claimed usable for posting. The three account variants overlap by design
(K2 and K3 are the BAS complete charts built on `se`), and the bundle keeps
each file separately rather than merging them.

## Skatterapport tax report structure

`lib/report-bundle.json`, typed by `lib/report.ts`, carries the structure of
`data/account_tax_report_data.xml`: 1 report (`Skatterapport`, country
`base.se`, root `account.generic_tax_report`, `allow_foreign_vat`), 1 column
(`balance`), 38 lines in 9 blocks and 28 explicit tax-tag expressions.
`aggregationFormula` keeps the ten line shortcuts; Odoo's
`_inverse_aggregation_formula` turns each into a `balance` aggregation
expression at load time (`account_report.py:581-615`), so
`aggregationLineCodes` records what those formulas read instead of inventing
XML ids. Sequences reproduce Odoo's XML `auto_sequence` counter and
`foldability` reproduces `_compute_foldability`
(`account_report.py:490-502`).

The report engine (formula evaluation, rendering, PDF/XLSX/UI export) is not
built, and no `account.report` rows are created, so report runtime behavior is
unknown.

## Chart template defaults

`seChartTemplateDefaults` turns `template_se.py`, `template_se_K2.py` and
`template_se_K3.py` into pure data under Odoo's snake_case field names: the
root `se` template has `code_digits` 4 and 16 company defaults (fiscal country
`base.se`, bank/cash/transfer prefixes 193/191/194, POS receivable,
currency-exchange income/expense, early-payment gain/loss, default sale and
purchase taxes, expense, income, receivable, payable and stock valuation);
K2 names itself and extends `se`; K3 extends K2; both repeat the four prefix
defaults. Every ref is checked against the bundle and an unknown target throws
`SeTemplateDefaultsError` code `unknown_template_default_target` (fail
closed), verified in `tests/template-defaults.test.ts`.

Odoo keys the company mapping by `self.env.company.id`; the mapping targets
the loaded company, so the id is the caller's. No loader consumes this mapping
in this package.

## Out of scope

| Area | Status | Reason |
| --- | --- | --- |
| ORM loading of the data files (`_load`, chart template loader) | **Out of scope** | The task ports pure, DB-free behavior only |
| Views (`partner_view.xml`, `account_journal_view.xml`, address form) | **Out of scope** | UI |
| `demo/demo_company.xml` | **Out of scope** | Demo data |
| `i18n/` translations | **Out of scope** | Locale data; the bundle keeps the `sv_SE` cells it reads |
| `migrations/1.1/end-migrate.py` | **Out of scope** | Database migration |
| Report engine, report UI, PDF/XLSX export | **Not built** | No engine consumes the report structure |
| POS / bank statement / payment providers | **Out of scope** | Not part of l10n_se |
| `account_edi_ubl_cii` dependency behavior | **Out of scope** | The SE addon itself only adds a manifest dependency |

Evidence: `odoo-old/addons/l10n_se/` at commit 67611077d3ee, the stdnum Luhn
semantics as imported by `account_move.py:6`, and the tests under
`packages/addon-l10n-se/tests/` (42 tests, 2443 expects).