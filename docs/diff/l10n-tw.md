# Taiwan localization behavior

`packages/addon-l10n-tw` ports the pure content of Odoo 20's `l10n_tw`
(Odoo commit `67611077d3ee`). The public entry point is
`packages/addon-l10n-tw/index.ts`; the typed data surfaces and helpers live
under `lib/` and stay private. There is no loader: the addon's CSV and XML
rows are represented as data, not written to `account.*` tables, so no
database, chart-loading or posting behavior is claimed.

The module has one Python file, `models/template_tw.py` (68 lines); everything
else is data. There is no UBN/VAT validation, partner/company country helper,
e-invoice export decision or domain/context builder in `l10n_tw` itself.

## Chart-template defaults

`twChartTemplateDefaults()` returns `TwChartTemplateDefaults`: `codeDigits`
plus per-row `company`, `accounts` and `journals` field mappings under Prisma
field names. Values are literal, translated text, or an xmlid ref tagged with
its target model. Every account and tax target is checked against the TW
bundle and an unknown one throws `TwDataError` code
`unknown_template_default_target`; `base.tw` is checked against the TW
country the bundle's tax groups declare.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_tw_template_data` | `l10n_tw/models/template_tw.py:9-13` | `twChartTemplateDefaults().codeDigits` | **Ported, verified**: `codeDigits` is `'4'`. |
| `_get_tw_res_company` | `template_tw.py:15-47` | `twChartTemplateDefaults().company` | **Ported, verified** for all 27 fields: anglo-Saxon accounting, fiscal country `base.tw`, bank/cash/transfer code prefixes `1100`/`1101`/`1103`, suspense/transfer accounts, deferred expense/revenue, POS receivable, currency-exchange income/expense, early-payment discount gain/loss, cash-difference income/expense, default sale/purchase taxes, expense/income/receivable/payable, production WIP and WIP overhead, `round_globally` rounding, stock valuation and production cost. |
| `_get_tw_account_journal` | `template_tw.py:49-60` | `twChartTemplateDefaults().journals` | **Ported, verified**: bank default account `1100`; cash name `Cash` (zh_TW `現金`), type `cash`, default account `1101`. |
| `_get_tw_account_account` | `template_tw.py:62-68` | `twChartTemplateDefaults().accounts` | **Ported, verified**: account `1315` sets `accountStockVariationId` to `5101`. |

Target storage: company fields live on `CompanyAccount`, except
`accountProductionWipAccountId` and `accountProductionWipOverheadAccountId`
(`CompanyStockAccount`) and `stockAccountProductionCostId`
(`CompanyMrpAccount`). `deferredExpenseAccountId` and
`deferredRevenueAccountId` have no column anywhere in the pinned schema; they
are kept as the source declares them, like the VN mapping.

## Chart, tax and address data

| Odoo 20 source | Rows | Rewrite representation | Status |
| --- | --- | --- | --- |
| `data/template/account.account-tw.csv` | 135 accounts | `TW_ACCOUNTS` | **Ported** as data |
| `data/template/account.tax-tw.csv` | 68 taxes, 290 repartition lines, 68 distinct tag names | `TW_TAXES`, `TW_TAG_NAMES` | **Ported** as data |
| `data/template/account.tax.group-tw.csv` | 19 groups | `TW_TAX_GROUPS` | **Ported** as data |
| `data/template/account.fiscal.position-tw.csv` | 8 positions | `TW_FISCAL_POSITIONS` | **Ported** as data |
| `data/res.city.csv` | 371 cities | `TW_CITIES` | **Ported** as data |
| `data/res_country_data.xml` | `base.tw enforce_cities=1` | `TW_COUNTRY_DEFAULTS.enforceCities` | **Ported** |
| `data/res_currency_data.xml` | `base.TWD active, position=before` | `TW_CURRENCY_DEFAULTS` | **Ported** |

The tax CSV is parsed with Odoo's `_parse_csv` continuation algorithm
(`account/models/chart_template.py:1352-1400`): a row with an `id` starts a
tax, rows without one append one repartition line each. Values are kept as
shipped: exact decimal amount text, `factor_percent` (including `-100` on the
GBRT tax lines), withholding flags, negative withholding amounts, active
flags, fiscal-position links and `original_tax_ids` filiation.

Faithful details and limits:

- Tag names are verbatim, including the leading spaces of ` P VAT EX 73`,
  ` P VAT EX 74` and ` T VAT LD 26`; Odoo matches tag names exactly.
- Three account rows carry the literal `False` for an empty many2many
  `tag_ids`; the bundle normalizes it to an empty list. What the Odoo ORM does
  with that literal is not verified.
- Tax names have no `name@zh_TW` column in the CSV and no PO entry; the
  bundle carries the English name only.
- Loading these rows into the database (creating accounts, taxes, groups and
  positions, tax rate versions, external identifiers) is **out of scope** here:
  no loader is built.
- The account chart is not claimed usable for posting; no journal, move or
  report engine consumes the data.

## Tax reports 401, 403 and 404

`TW_TAX_REPORTS` carries the full structure of `tax_report_401.xml`,
`tax_report_403.xml` and `tax_report_404.xml` as generated data.

| XML records | Count | Rewrite representation |
| --- | --- | --- |
| `account.report` | 3 | report header: name en/zh, root report ref, country ref, filters, only-tax-exigible |
| `account.report.column` | 6 | `columns` (name en/zh, expression label, figure type, sequence) |
| `account.report.line` | 144 (49/76/19) | `lines` (code, name en/zh, hierarchy level, parent, sequence, foldability) |
| `account.report.expression` | 191 (64/101/26) | `expressions` per line (label, engine, verbatim formula, subformula) |

The XML sets no sequence: recorded values are Odoo's XML-loader
`auto_sequence` counter (`odoo/tools/convert.py:628, :661-666`), one counter per
file shared across models (report 10, columns 20-30, lines from 40).
Foldability is the XML value when set, else Odoo's `_compute_foldability`
(`account/models/account_report.py:490-502`): lines with children are
`always_unfolded`, aggregation/external lines `never_unfolded`, others
`always_unfolded`. Report and column names merge the `zh_TW` PO translations,
which the XML leaves out.

`twReportReferences(report)` and `twAllReportReferences()` reproduce what
each formula reads:

- `tax_tags`: `formula.lstrip('-'`)` exactly, per
  `_get_tax_tags_domain` (`account_account_tag.py:87-95`).
- `aggregation`: Odoo's term split and `line_code.expression_label` pairs, per
  `_get_aggregation_terms_details` (`account_report.py:972-995`), including
  `if_other_expr_(above|below)` subformula references.
- `account_codes`: `ACCOUNT_CODES_ENGINE_TERM_REGEX` terms
  (`account_report.py:28-35`, `:755-764`), including sign, excluded prefixes
  and balance character.

All 107 aggregation line codes referenced by the three reports exist in their
own report. 71 distinct tax tags are referenced; `twUnmatchedTaxTags()`
reports 8 references whose tag no TW tax produces:

| Report | Tag | Why |
| --- | --- | --- |
| 401, 403 | `NI VAT 15` | no tax repartition line carries it |
| 401, 403 | `P VAT EX 73` | the bundle has ` P VAT EX 73` (leading space) |
| 401, 403 | `P VAT EX 74` | the bundle has ` P VAT EX 74` (leading space) |
| 403 | `T VAT 6` | no tax repartition line carries it |
| 403 | `T VAT LD 26` | the bundle has ` T VAT LD 26` (leading space) |

These are Odoo data gaps preserved verbatim, not parse errors.

Status of the report behavior:

| Area | Status |
| --- | --- |
| XML structure and formulas | **Ported**, counts pinned by `tests/report.test.ts` |
| Formula reference extraction | **Ported**, pinned by `tests/report-references.test.ts` |
| Database rows for reports | **Out of scope**: no loader |
| Report evaluation, rendering, PDF/XLSX export and UI | **Unknown / not built**: no engine consumes the rows |
| Odoo fields the XML does not set (availability, figure types, ...) | **Unknown**: left at the Odoo/database default, no parity claimed |

## Out of scope

- UBN/VAT validation, partner/company country helpers beyond the
  `enforce_cities` data, e-invoice export decisions and domain/context
  builders: `l10n_tw` contains none of these. E-invoicing lives in the separate
  `l10n_tw_edi_ecpay*` addons, which are not ported here (only their storage
  sidecars exist in `pkg-db`).
- Views, report templates, demo data, translation loading and the ORM loading
  of every data file.
- The account chart's use for posting, reconciliation or tax closing.

## Registration

The package is a Bun workspace member (`packages/*`) and has no
`.dependency-cruiser.cjs` tier: localization addons are not listed in
`ADDON_TIERS` (the same is true of `addon-l10n-vn`, `addon-l10n-cn`,
`addon-l10n-uk` and `addon-l10n-us`). It imports no other package.

## Evidence

- `packages/addon-l10n-tw/tests/bundle.test.ts`: counts, reference closure,
  pinned account/tax/group/position/city rows and the TWD settings.
- `packages/addon-l10n-tw/tests/template-defaults.test.ts`: every source
  default and the fail-closed cases for a missing account, tax, journal
  account and country.
- `packages/addon-l10n-tw/tests/report.test.ts`: report headers, structure
  counts, sequences, foldability, parent tree, verbatim formulas and the 403
  external expressions.
- `packages/addon-l10n-tw/tests/report-references.test.ts`: the three engine
  parsers, per-report aggregation closure and the unmatched tag list.
- `bun test` in the package: 33 tests, 601 expects, 4 files.
- `bun check` in the package: no type errors.
- `bun lint packages/addon-l10n-tw` and `bun fmt packages/addon-l10n-tw`: clean.

Generators: `packages/addon-l10n-tw/generate/bundle.ts` and
`generate/reports.ts`, run against the pinned checkout; they assert every
count and reference and rewrite `lib/bundle.json` and
`lib/report-bundle.json`.
