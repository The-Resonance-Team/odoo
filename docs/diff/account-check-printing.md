# Account check printing

## Scope

Odoo 20 `account_check_printing` adds check printing to the accounting
models. Its Python side is four model files and one company/settings field
set: `models/account_payment.py` (367 lines), `models/account_journal.py` (120),
`models/account_payment_method.py` (14), `models/res_company.py` (44) and
`models/res_config_settings.py` (47). The rest of the addon is views, data,
security, the pre-numbered checks wizard, report templates and translations.

The rewrite lives in `packages/addon-account-check-printing`: one root entry
point, `index.ts`, with `lib/` private (check values, journal sequencing, print
planning, stub pages, payment method, settings defaults). Tests import only
the root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/account_check_printing/` unless stated otherwise).
Line numbers are that checkout's.

"Ported" means the pure body is in `addon-account-check-printing` and
unit-tested; it does not mean the ORM writes, SQL, report engine or locale
formatting around it is ported. Stub amounts are returned as numbers, not
`formatLang` strings.

## Method mapping

### `account.payment` (`models/account_payment.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `check_amount_in_words`, `check_manual_sequencing`, `check_number`, `payment_method_line_id`, `show_check_number`, `check_layout_available` fields | `13-36` | none | **Out of scope**: field storage and compute wiring. The values are inputs of the ported functions. |
| `_compute_show_check_number` | `38-44` | `computeShowCheckNumber` | **Ported**: check method and a set number. No Odoo unit test for the flag; evidence `tests/check-values.test.ts`. |
| `_constrains_check_number` | `46-50` | `validateCheckNumber`, `isDecimal` | **Ported**: Python `str.isdecimal` (Unicode decimal digits) and the message. |
| `_constrains_check_number_unique` | `52-85` | none | **Out of scope**: SQL and ORM constraint. |
| `_compute_check_amount_in_words` | `87-93` | none | **Out of scope**: delegates to `res.currency.amount_to_text` (base, num2words), which is not this addon's logic and is not ported. |
| `_compute_check_number` | `95-102` | `computeCheckNumber` | **Ported**: manual sequencing plus the check method take the sequence value, else none. |
| `_inverse_check_number` | `104-108` | `computeCheckNumberPadding` | **Ported**: the padding is the number length; the sequence write is the caller's. |
| `fields_get` | `110-117` | none | **Out of scope**: ORM field description. |
| `_get_trigger_fields_to_synchronize` | `119-121` | none | **Out of scope**: ORM. |
| `_get_aml_default_display_name_list` | `123-142` | `buildAmlDefaultDisplayNameList` | **Ported**: the label parts `Checks - <number>` and the optional memo. Evidence: `test_check_label` (`tests/test_print_check.py:198-210`) and the memo case (:365-367); the 'Checks' label translation is not ported. |
| `action_post` | `144-149` | none | **Out of scope**: sequence allocation, write and super() post. The number decision is covered by `computeCheckNumber`. |
| `print_checks` | `151-192` | `selectPaymentsToPrint`, `computeNextPreNumberedCheckNumber`, `planPrintChecks` | **Ported** for the decisions: valid payments filter, the no-payment and mixed-journal messages, the wizard next number, and the manual branch's draft post list. The SQL last-number lookup and the action dicts are the caller's. Evidence: `test_print_great_pre_number_check` (`tests/test_print_check.py:212-232`) for the increment. |
| `action_void_check` | `194-196` | none | **Out of scope**: state actions. |
| `do_print_checks` | `198-209` | `resolveCheckLayout` | **Ported** for the layout choice (journal over company, disabled as missing) and its redirect message. The report action lookup, the is_sent write and the report call are the caller's. |
| `_check_fill_line` | `214-215` | `fillCheckLine` | **Ported**: amount plus a space, padded with '*' to 200 code points. |
| `_check_build_page_info` | `217-234` | `buildCheckPageInfo` | **Ported**: the page values, VOID after the first page, and the stub-cropped flag. `format_date`/`formatLang` are the caller's; the currency is passed through. |
| `_check_get_pages` | `236-243` | `buildCheckPages` | **Ported**: one page per stub page, or one empty page. |
| `prepare_vals` | `251-295` | `prepareStubLine` | **Ported** for the values and the allocated-gross carry: number, signed totals, residual dash, paid/discount/writeoff split. Evidence: the EPD, writeoff, grouped writeoff, grouped discount and multi-currency cases of `tests/test_print_check.py` (:131-165, :369-584) translated to numbers. Locale formatting is not ported. |
| `writeoff_ratio` | `307` | `computeWriteoffRatio` | **Ported**: the unpaid share, zero when nothing was paid or an EPD applies. |
| type groups | `327-331` | `stubTypeGroup` | **Ported**: the Bills/Refunds label per move type. The grouping and ordering are ORM operations, out of scope. |
| reconciliation decoding, term lines, total paid | `297-323` | none | **Out of scope**: recordsets, partial reconciles and currency conversion; the caller supplies invoices, partials, ratio and EPD facts. |
| stub pagination | `350-367` | `paginateStubLines` | **Ported**: crop to one page (8 lines plus an ellipsis slot) versus multi-page split of 9 with a header moved off a page end. Evidence: the page counts of `tests/test_print_check.py:77-84` and `:122-129`. |

### `account.journal` (`models/account_journal.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_default_outbound_payment_methods` | `13-17` | none | **Out of scope**: ORM `env.ref`. |
| `check_manual_sequencing`, `check_sequence_id`, `check_next_number`, `bank_check_printing_layout` fields | `19-41` | none | **Out of scope**: field storage. |
| `_get_check_printing_layouts` | `43-46` | `getCheckPrintingLayouts` | **Ported**: the company layout selection without 'disabled'. |
| `_compute_check_next_number` | `48-55` | `computeCheckNextNumber` | **Ported**: the sequence's next char, or '1' without a sequence. |
| `_inverse_check_next_number` | `57-77` | `validateCheckNextNumber` | **Ported**: numeric-only, not below the sequence, at most 2147483647, and the resulting padding. Evidence: `test_number_exceeds_int32_limit` (:586-601) and `test_set_non_numeric_check_next_number_on_journal` (:603-610). The sequence write is the caller's. |
| `create` / `_create_check_sequence` | `79-94` | none | **Out of scope**: ORM create. |
| `_get_journal_dashboard_data_batched` | `96-103` | none | **Out of scope**: dashboard ORM data. |
| `action_checks_to_print` | `105-120` | none | **Out of scope**: window action. |

### `account.payment.method` and company settings

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_payment_method_information` | `models/account_payment_method.py:10-14` | `getPaymentMethodInformation` | **Ported**: the `check_printing` entry (multi, bank). Odoo merges it with the base map; the caller merges. |
| company check fields and defaults | `models/res_company.py:11-43` | `CHECK_PRINTING_DEFAULTS` | **Ported** as values: disabled layout, date label on, multi-stub off, 0.25 margins. The fields themselves are storage. |
| settings related fields | `models/res_config_settings.py:10-47` | none | **Out of scope**: `related` field mirrors. |

## Out of scope

- Views, data, security, the pre-numbered checks wizard and its views, report
  templates and translations.
- All ORM writes, SQL, sequence allocation, dashboard data, window actions and
  the report engine.
- `res.currency.amount_to_text` (num2words, base addon), `formatLang` and
  `format_date` (locale formatting).
- The `account` base behavior this addon extends (payment state machine,
  reconciliation, EPD helpers, multi-currency conversion).

## Unknown

- No differential run against Odoo. Expected values come from the source and
  the cited `tests/test_print_check.py` cases, translated from formatted
  strings to numbers.
- The exact `formatLang` strings (symbol placement, non-breaking spaces,
  grouping) are not ported, so the Odoo assertions cannot be compared
  literally.
- `_check_make_stub_pages` raises `StopIteration` for a reconciled move type
  outside the Bills/Refunds groups (`next(group ...)`, :331). The port exposes
  `stubTypeGroup` returning null instead of modelling the crash.
- The writeoff/EPD split depends on Odoo's reconciliation facts
  (`partials`, `writeoff_ratio`, EPD line amounts); the formulas are ported
  but the fact-gathering is not, so end-to-end parity is not established.
- `validateCheckNextNumber` always applies the int32 check; Odoo applies it
  only when the journal has a check sequence. Journals get one on create, so
  the difference is unreachable in practice but not proven.

## Intentional differences

- Recordsets and ORM fields are plain input objects; Odoo `False` is `null`.
- Formatted strings become numbers (stub lines) or pass-through values (page
  amount, currency); the caller formats.
- The page's `stub_lines` is `false` for the empty page, like Odoo's
  `[False]`.
- Messages and labels are returned in English, untranslated.
