# Sri Lanka localization behavior

`packages/addon-l10n-lk` ports the pure, DB-free parts of Odoo 20's
`l10n_lk` addon (pinned odoo-old commit `67611077d3ee`). The public entry
point is `packages/addon-l10n-lk/index.ts`; every module under `lib/` is
private. The package has no runtime dependency: it only returns values and
decisions, and the caller owns recordsets, storage, views and PDF output.
`lib/bundle.json` and `lib/report-bundle.json` are generated data (not
linted source) produced once by `generate/bundle.ts` and a one-off report
generator; nothing reads odoo-old at runtime.

## Tax invoice sequence

Source: `odoo-old/addons/l10n_lk/models/account_move.py:13-34, 40-51,
54-65, 131-226`; Odoo tests:
`odoo-old/addons/l10n_lk/tests/test_lk_tax_invoice_sequence.py`.

The sequence is `YYMMM_QQQQ_XXXXX` (for example `26MAY_BRN01_00001`):
two-digit year, hardcoded English month abbreviation, journal code and a
zero-padded sequence. It never resets, so it continues across months and
years.

### Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's output; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `LK_MONTH_ABBR`, `LK_MONTH_BY_ABBR` | `account_move.py:13-27` | `LK_MONTH_ABBR`, `LK_MONTH_BY_ABBR` | **Ported, verified** for all twelve months. |
| `LK_TAX_INVOICE_REGEX`, `LK_TAX_INVOICE_FORMAT`, `LK_TAX_INVOICE_MAX_LENGTH` | `account_move.py:29-34` | same names in `lib/sequence.ts` | **Ported, verified** by matching and formatting vectors; the regex is translated from Python named groups to JavaScript named groups (same language). |
| `_lk_sql_seq_regex` | `account_move.py:40-51` | `lkSqlSeqRegex` | **Ported, verified**: no named group and no lazy quantifier remain, and valid LK names still match (Odoo `test_lk_sql_seq_regex`). PostgreSQL's own regex evaluation is not run. |
| `_constrains_l10n_lk_sequence_length` | `account_move.py:54-65` | `checkLkSequenceLength` | **Ported, verified** at 40 and 41 characters. Odoo raises `UserError`; the rewrite returns its message. The ORM constraint trigger is not ported. |
| `_get_last_sequence` | `account_move.py:131-162` | `lkLastSequence` | **Ported as a pure selection** (journal, `name != '/'`, origin exclusion, optional prefix, LK regex, greatest `sequence_number`), verified on an in-memory candidate list. The SQL query, `sequence_prefix` subselect and flush are out of scope. Ties keep the first input row; Odoo leaves ties to PostgreSQL, so tie order is **Unknown**. |
| `_sequence_matches_date` | `account_move.py:164-180` | `lkSequenceMatchesDate` | **Ported, verified** for matching month/year, wrong month, wrong year, missing date and missing name. Non-LK names and unknown month abbreviations return `null` because Odoo calls `super()`; the standard implementation is not duplicated. |
| `_get_starting_sequence` | `account_move.py:182-188` | `lkStartingSequence` | **Ported, verified** for date, invoice-date and today fallbacks, and for journal codes with lowercase, digits and hyphens. The base fiscal-year/staggered-year part is not needed by the LK branch and is out of scope. |
| `_deduce_sequence_number_reset` | `account_move.py:190-194` | `lkDeduceSequenceNumberReset` | **Ported, verified**: `never` for an LK name, `null` (fallback) otherwise. |
| `_get_sequence_format_param` | `account_move.py:196-214` | `lkSequenceFormatParam` | **Ported, verified**: exactly the ten Odoo keys with the Odoo values; `null` on the same fallback conditions (non-string, no match, unknown month). |
| `_get_next_sequence_format` | `account_move.py:217-226` | `lkNextSequenceFormat` | **Ported, verified** for a month change and a year change; `seq` stays at the last used number because Odoo increments it in `_locked_increment`. The standard format computation is delegated. |
| `_is_last_from_seq_chain` | `account_move.py:228-246` | callback input of `lkIsEndOfSeqChain` | **Out of scope** (database query): its boolean result enters the ported chain check as a callback; no SQL is run. |
| `_is_end_of_seq_chain` | `account_move.py:248-291` | `lkIsEndOfSeqChain` | **Ported, verified** for consecutive months, a gap, a not-last record, independent journal codes, unordered input and an empty batch. The `super()` branch for non-LK records and the database lookup are the caller's. |

### Verified versus unknown

Verified by `packages/addon-l10n-lk/tests/sequence.test.ts`,
`tests/sequence-chain.test.ts` and `tests/resequence.test.ts`: every Odoo
sequence test whose behavior is reachable without the ORM, plus unit
boundaries. Unknown or not implemented:

- Record sets, field compute/store triggers, the ORM constraint and the
  SQL query of `_get_last_sequence` / `_is_last_from_seq_chain`.
- The standard `super()` sequence implementation; LK functions return
  `null` to delegate instead of reimplementing it.
- Journal codes containing characters outside `[A-Za-z0-9]` (for example
  `BR-NC`): Odoo still builds the starting sequence from the code, but the
  LK regex does not match it afterwards, so later formatting falls back to
  the standard sequence. The rewrite reproduces both facts.
- Python/JavaScript regex differences outside the ASCII LK alphabet.

## Tax invoice qualification and VAT registration

Sources: `account_move.py:67-129`,
`odoo-old/addons/l10n_lk/models/res_partner.py:9-28`,
`res_company.py:6-13`, `views/report_invoice.xml:3-41`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_l10n_lk_is_tax_invoice_company` | `account_move.py:67-83` | `isLkTaxInvoice` | **Ported, verified** for both parties VAT-registered, non-LK country, debit note and taxable lines. The commercial partner's VAT status is an input, as Odoo reads `commercial_partner_id`. |
| `_l10n_lk_has_taxable_taxes` | `account_move.py:91-116` | `hasLkTaxableTaxes` | **Ported, verified** for 18%, zero-rated, both, exempt, exempt+18, no tax, WHT/AIT, mixed product lines and section/note lines. The chart-template `ref()` lookups become the tax-group xmlids in `LK_TAX_GROUP_XMLIDS`, injectable for tests. |
| `_l10n_lk_use_tax_invoice_sequence` | `account_move.py:118-129` | `useLkTaxInvoiceSequence` | **Ported, verified** for a sale invoice, a refund, a vendor bill and a receipt. `is_sale_document(include_receipts=False)` is an input so the base document-type table is not duplicated. |
| `_get_name_invoice_report` | `account_move.py:85-89` | `lkInvoiceReportName` | **Ported, verified** for LK, another country and no country. |
| Invoice title, Supply Date, Mode of Payment | `views/report_invoice.xml:4-19` | `lkInvoiceTitle`, `lkSupplyDateLabel`, `lkShowModeOfPayment` | **Ported, verified** for both branches. QWeb rendering is out of scope. |
| Address block t-sets | `views/report_invoice.xml:30-40` | `lkAddressLayout` | **Ported, verified** for the four (has shipping, tax invoice) combinations. The actual address widgets are out of scope. |
| `_compute_l10n_lk_vat_registered` | `res_partner.py:19-28` | `computeLkVatRegistered` | **Ported, verified** for 13+ digits ending 7000, the demo `123456789-7000`, separators, too few digits and another suffix. Digit selection uses `\p{Nd}`; Python's `str.isdigit()` also accepts non-decimal numeric characters (superscripts), which are **not modelled**. The stored field, its inverse and the company related field are out of scope. |
| `l10n_lk_vat_registered` fields/views | `res_partner.py:9-17`, `res_company.py:6-13`, partner/company views | none | **Out of scope**: storage, related field and views. |

## Chart template and data bundle

Sources: `odoo-old/addons/l10n_lk/models/template_lk.py:8-76` and
`odoo-old/addons/l10n_lk/data/template/*.csv`.

| Odoo 20 part | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_lk_template_data` (`code_digits`) | `template_lk.py:10-13` | `lkChartTemplateDefaults().codeDigits` | **Ported, verified**: `'6'`. |
| `_get_lk_res_company` | `template_lk.py:16-43` | `lkChartTemplateDefaults().company` | **Ported, verified** field by field, keyed by the Odoo field names. No storage mapping is claimed (there is no loader). |
| `_get_lk_account_journal` | `template_lk.py:45-54` | `lkChartTemplateDefaults().journals` | **Ported, verified**. |
| `_get_lk_account_account` | `template_lk.py:56-67` | `lkChartTemplateDefaults().accounts` | **Ported, verified** for all nine accounts. |
| `_get_account_parent_xmlid` | `template_lk.py:69-76` | `lkAccountParentXmlid` | **Ported, verified** for 1101/1102/1106, another prefix and another template code. |
| Chart CSVs | `data/template/account.account-lk.csv`, `account.tax-lk.csv`, `account.tax.group-lk.csv`, `account.fiscal.position-lk.csv`, `account.depreciation.model-lk.csv` | `LK_ACCOUNTS`, `LK_TAXES`, `LK_TAX_GROUPS`, `LK_FISCAL_POSITIONS`, `LK_DEPRECIATION_MODELS` | **Ported as data** (145 accounts, 57 taxes, 5 groups, 2 positions, 9 models) with the US/CN/UK bundle pattern. The loader that writes them into the database is out of scope. |
| Account tags | `data/account.account.tag.csv` | `LK_ACCOUNT_TAGS` | **Ported as data** (3 tags); the tags are loaded as regular data in Odoo, not by the chart template. |

Every xmlid referenced by the template defaults resolves against the shipped
bundle; a missing target throws `LkTemplateTargetError` with code
`unknown_template_default_target` instead of returning a dangling default.

## Tax report structure

Sources: `odoo-old/addons/l10n_lk/data/form_vat001.xml` (1206 lines) and
`form_wht001.xml` (556 lines).

`LK_VAT_REPORT` and `LK_WHT_REPORT` in `lib/report.ts` carry the structure
as generated data: report header, columns, lines (code, name, hierarchy
level, parent, sequence, foldability) and expressions (label, engine,
verbatim formula, subformula, references).

| XML records | VAT-001 | WHT-001 | Rewrite representation |
| --- | --- | --- | --- |
| `account.report` | 1 | 1 | report header (`sequence` 10 and 20, country `base.lk`, root `account.generic_tax_report`) |
| `account.report.column` | 6 | 4 | `columns` (name, expression label, figure type, sequence) |
| `account.report.line` | 57 | 21 | `lines` (code, name, hierarchy level, parent, sequence, foldability) |
| `account.report.expression` | 146 | 76 | `expressions` per line (label, engine, verbatim formula, subformula, references) |

The XML sets no sequence except the report's own: the recorded values
reproduce Odoo's `auto_sequence` counter (`odoo/tools/convert.py:628,
662-666`), which adds 10 per record of a model with a sequence field and does
not advance when the XML sets the field explicitly. VAT columns are therefore
10-60 and lines start at 70; WHT columns are 10-40 and lines start at 50.
Foldability is the explicit XML value when present (VAT `LK_VAT_001E_R3` is
`foldable`) and `_compute_foldability` (`account_report.py:490-502`)
otherwise. Each expression records what its formula reads: 31 distinct tax
tags for VAT and 51 for WHT, and every aggregation line code reference
resolves to a line in the same report.

Status:

| Area | Status |
| --- | --- |
| XML structure and formulas | **Ported**, counts pinned by `tests/report.test.ts` |
| Report engine (formula evaluation, rendering) | **Unknown / not built**: no engine consumes the rows, so evaluation behavior is unknown |
| PDF/XLSX export and UI | **Not built** |
| Database rows and ORM loading | **Out of scope** (no loader in this package) |
| Odoo fields not set by the XML (active, availability, filters, ...) | **Unknown**: left at the database default, no parity claimed |

## Evidence

`packages/addon-l10n-lk/tests/` has 8 test files and 64 tests (1211
assertions) covering the bundle counts and references, the report structure,
the template defaults, the sequence format, the sequence chain, the
resequence ordering, the tax-invoice decisions and the report display
decisions.

Reference sources: `odoo-old/addons/l10n_lk/` at commit `67611077d3ee`
(`models/account_move.py`, `models/account_resequence.py`,
`models/res_company.py`, `models/res_partner.py`,
`models/template_lk.py`, `data/`, `views/report_invoice.xml`,
`tests/test_lk_tax_invoice_sequence.py`) and the `account` sequence mixin
(`addons/account/models/sequence_mixin.py`).
