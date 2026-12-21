# North Macedonia localization behavior

`packages/addon-l10n-mk` ports the pure, DB-free parts of Odoo 20's
`l10n_mk` addon. The public entry point is `packages/addon-l10n-mk/index.ts`;
`lib/` (bundle, defaults, report, taxable-supply-date) stays private. The
package imports no other addon, so no addon tier is declared in
`.dependency-cruiser.cjs`.

There is no database loader and no ORM wiring. The addon's data files are
carried as generated JSON bundles and the two model behaviors as pure
functions. `_init`/`_inherit` registration, the chart-template loading of
`account.account`, `account.tax`, `account.tax.group` and
`account.fiscal.position` rows, tax tags as report expressions, views, PDF/XLSX
export and the report engine are out of scope for this slice.

## Deployment data and chart-template defaults

`lib/bundle.json` is generated from the pinned `odoo-old` sources by
`generate/bundle.ts`; `lib/bundle.ts` is its typed surface. Parsing follows
`account.chart.template._parse_csv` (chart_template.py:1347-1400): a row with
an `id` starts a record, following rows without one append a one2many entry,
empty values are skipped, and `tag_ids` split on `||` (`:33`, `:1344`).

| Source (l10n_mk) | Rows | Rewrite representation |
| --- | --- | --- |
| `data/template/account.account-mk.csv` | 432 accounts | `MK_ACCOUNTS`: xmlid, code, name en/mk, account type, reconcile, non-trade |
| `data/template/account.tax.group-mk.csv` | 4 groups | `MK_TAX_GROUPS`: xmlid, name, country MK |
| `data/template/account.tax-mk.csv` | 8 taxes, 36 repartition lines | `MK_TAXES`: sequence, names, exact amount text, amount type, tax use, group, active, fiscal-position and original-tax refs, repartition lines (type, document type, split tag names, factor, account) |
| `data/template/account.fiscal.position-mk.csv` | 2 positions, 11 account mappings | `MK_FISCAL_POSITIONS`: sequence, name, auto-apply, country, source/destination account pairs |
| tax CSV `tag_ids` | 19 distinct tags | `MK_TAG_NAMES`, first-seen order |

Chart-template defaults come from `template_mk.py:9-22`:
`mkChartTemplateDefaults()` returns `codeDigits: '6'` and the five
`_get_mk_res_company` fields (`accountFiscalCountryId` base.mk,
`incomeAccountId` 730, `expenseAccountId` 701, `receivableAccountId` 120,
`payableAccountId` 220) under the Prisma field names used by the repo. Keys
are tagged `literal`, `text` or `ref` with the target model, and every target
is checked against the shipped bundle: a missing one throws `MkDataError`
code `unknown_template_default_target` instead of returning a dangling
default. Odoo keys the mapping by `self.env.company.id`; the rewrite targets
the company being loaded, so the id is the caller's.

`mkAccountCode(code, codeDigits)` reproduces the code padding of
chart_template.py:462 and :548-553. The format spec `f'{code:<0{digits}}'` is
left-aligned zero fill, so `'120'` at 6 digits is `'120000'`, not `'000120'`,
and a code at least as long as the width is unchanged.

Faithful details:

- The fiscal-position CSV header is `"name@mk"` with a leading space, so
  Odoo's `csv.DictReader` key is `' name@mk'`. chart_template.py:576-585
  splits at `@`, finds the unknown field `' name'` and drops the key: the
  Macedonian position names are never stored. The bundle therefore records no
  `mk` name for the two positions; the account and report CSVs have no such
  space and keep their translations.
- The translation keys are the literal Odoo suffixes `mk` and `ru`
  (`MkTranslatedText`). The `res.lang` code is `mk_MK`; whether Odoo resolves
  the short `@mk` suffix is not claimed.
- An empty `factor_percent` stays null in the bundle (Odoo's field default 100
  applies); the reverse-charge and foreign-supplier taxes carry `-100` on
  their second tax line.
- The reverse-charge and foreign-supplier tax lines use compound tags
  (`26||17`, `24||13`), stored split as `['26', '17']` and `['24', '13']`.

### Status

| Area | Status |
| --- | --- |
| CSV parsing, counts, references | **Ported**, pinned by `tests/bundle.test.ts` |
| Chart-template defaults and code padding | **Ported**, pinned by `tests/template-defaults.test.ts` |
| Applying the bundle to database rows | **Not built**: no loader in this slice |
| Odoo's rename-and-recreate reload | **Not built** |
| Translations (a real language loader) | **Unknown**: raw suffixes only |

## VAT-04 tax report structure

`lib/report-bundle.json`, typed by `MK_TAX_REPORT` in `lib/report.ts`, carries
the structure of `data/tax_report.xml`: 1 report, 2 columns, 22 lines and 32
expressions.

| XML records | Count | Representation |
| --- | --- | --- |
| `account.report` | 1 | header (name en/ru, country ref, root report ref, foreign VAT, availability) |
| `account.report.column` | 2 | `columns` (sequence, name en/mk, expression label) |
| `account.report.line` | 22 | `lines` (code, name en/mk, hierarchy level, parent, sequence, foldability, expressions) |
| `account.report.expression` | 32 | per line (label, engine, verbatim formula, subformula, references) |

The XML sets no sequence: the recorded values are Odoo's XML-loader
`auto_sequence` counter (convert.py:628, :662-666), shared across the file:
report 10, columns 20-30, lines 40-250 in depth-first document order.
Hierarchy is the XML value when set, otherwise `_compute_hierarchy_level`
(account_report.py:468-475); both section lines are 0 and every child 3.
Foldability is `_compute_foldability` (account_report.py:488-502) with no
groupby: a line with children is always unfolded, otherwise an
aggregation/external expression makes it never unfolded, else always
unfolded.

References follow the model code: `tax_tags` formulas name one tag with a
leading `-` stripped (account_account_tag.py:87-95); the single aggregation
formula is parsed by `_get_aggregation_terms_details`
(account_report.py:969-995). Of the 27 tax-tag references, 19 have a matching
MK tax tag and 8 (08, 09, 10, 11, 14, 15, 18, 19) are report-only. The four
`external` expressions are opaque (they read `account.report.external.value`
at runtime), so they record no references even where their formula names line
codes; `l10n_mk_20` appears only in such a formula and no line defines it.

### Status

| Area | Status |
| --- | --- |
| XML structure, formulas and computed fields | **Ported**, counts pinned by `tests/report.test.ts` |
| Database rows for the report | **Not built** |
| Report engine (formula evaluation, rendering) | **Unknown / not built** |
| PDF/XLSX export and UI | **Not built** |
| Fields the XML does not set (active, figure types, filters) | **Unknown**: no parity claimed |

## Taxable supply date and currency rate dates

`lib/taxable-supply-date.ts` ports the `account.move` extensions of
`l10n_mk/models/account_move.py:8-27`. `country_code` is
`company_id.account_fiscal_country_id.code` (account/models/account_move.py:338),
not the partner country. Dates are ISO strings; null is Python False. The
functions return the value Odoo would assign instead of writing fields.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_show_taxable_supply_date` | `l10n_mk/models/account_move.py:11` over `account/models/account_move.py:1145-1147` | `mkShowTaxableSupplyDate` | **Ported, verified** for draft, posted with/without a taxable supply date, entries, cancel and a non-MK country. The base compute sets False and MK filters the recordset; ORM writes are not ported. |
| `_compute_taxable_supply_date_placeholder` | `l10n_mk/models/account_move.py:15-18` over `:1149-1151` | `mkTaxableSupplyDatePlaceholder` | **Ported, verified** for MK and non-MK. The `_()` translation is not ported: the English source string is returned. |
| `_get_accounting_date_source` | `l10n_mk/models/account_move.py:21` over `:901-903` | `mkAccountingDateSource` | **Ported, verified** for MK with/without a taxable supply date, a non-MK country with one, and the invoice-date/date fallbacks. Feeds `_compute_date` (:906-921) and posting (:6368), which are addon-account behavior and not duplicated here. |
| `_get_invoice_currency_rate_date` | `l10n_mk/models/account_move.py:24` over `:1164-1166` | `mkInvoiceCurrencyRateDate` | **Ported, verified** for the MK override, invoice-date fallback and today fallback. |
| `_get_default_currency_rate_date` | `l10n_mk/models/account_move.py:27` over `:1168-1170` | `mkDefaultCurrencyRateDate` | **Ported, verified** for the MK override, invoice-date fallback and `create_date.date()` fallback (ISO date part). |

The Odoo test `tests/test_taxable_supply_date_with_lock_dates.py` is mirrored
only where it exercises these methods: every `post=False` case expects the
taxable supply date as accounting date, which `mkAccountingDateSource`
returns for the four invoice-date/taxable-date pairs. Its `post=True` cases
expect 2025-06-23 (the frozen today): posting re-runs
`_get_accounting_date` against the purchase and tax lock dates, which is
`addon-account` posting behavior outside this package. The
`test_currency_rate_manual_change` case needs currency conversion tables and
posting, also outside this slice.

Unknown or not implemented:

- ORM field wiring, `precompute`/store flags, the `@api.depends` graph, recordset
  iteration, UI visibility and translations.
- The posted accounting date and currency-rate recomputation paths described
  above.
- Journal lock-date banners (`tax_lock_date_message`).

Evidence: `odoo-old/addons/l10n_mk/models/account_move.py`,
`odoo-old/addons/l10n_mk/tests/test_taxable_supply_date_with_lock_dates.py`,
`odoo-old/addons/account/models/account_move.py`, and the tests under
`packages/addon-l10n-mk/tests/`.
