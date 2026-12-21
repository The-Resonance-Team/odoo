# Bulgaria localization behavior

`packages/addon-l10n-bg` ports the pure behavior of Odoo 20's `l10n_bg`
addon (`odoo-old/addons/l10n_bg`). The public entry point is
`packages/addon-l10n-bg/index.ts`; the data surfaces and decisions live in
private `lib/` modules. The addon's data files are loaded through the ORM by
Odoo's chart-template loader; that loading, the views, the invoice/PDF reports
and the tax-report engine are not ported, so no database or rendering behavior
is claimed.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo behavior; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_bg_template_data` | `l10n_bg/models/template_bg.py:9-13` | `bgChartTemplateDefaults().codeDigits` | **Ported**: `'6'` account code digits, pinned by `tests/template-defaults.test.ts`. |
| `_get_bg_res_company` | `l10n_bg/models/template_bg.py:15-35` | `bgChartTemplateDefaults().company` | **Ported as data**: 15 company defaults with their xmlid targets, fail-closed against the bundle. Writing them to `res.company`/`CompanyAccount` is out of scope. |
| `account.account-bg.csv` rows | `l10n_bg/data/template/account.account-bg.csv` | `BG_ACCOUNTS` | **Ported as data**: 332 accounts (id, en/bg name, code, type, reconcile, non-trade). Creating rows and company links is out of scope. |
| `account.tax.group-bg.csv` rows | `l10n_bg/data/template/account.tax.group-bg.csv` | `BG_TAX_GROUPS` | **Ported as data**: 3 Bulgarian groups. |
| `account.tax-bg.csv` rows | `l10n_bg/data/template/account.tax-bg.csv` | `BG_TAXES` | **Ported as data**: 25 taxes and 112 repartition lines, with grouped continuation rows, tags, accounts, fiscal positions and `active=False` rows preserved. |
| `account.fiscal.position-bg.csv` rows | `l10n_bg/data/template/account.fiscal.position-bg.csv` | `BG_FISCAL_POSITIONS` | **Ported as data**: 4 auto-apply positions (domestic, EU B2B, EU B2C, outside EU). |
| `_get_fiscal_position` on those positions | `account/models/partner.py:261-291` (generic engine) | `bgFiscalPositionFor`, `bgFiscalPositionMatchRows` | **Ported, verified** for domestic, EU with/without VAT, non-EU, manual position, no country and delivery-address cases. The engine itself is `@odoo/pkg-tax/fiscal-position`; this package binds the BG rows. |
| `tax_report.xml` structure | `l10n_bg/data/tax_report.xml` | `BG_TAX_REPORT` | **Ported**: 1 report, 1 column, 40 lines, 32 declared expressions, the 5 `aggregation_formula` shortcuts, auto-sequence order and computed hierarchy levels. Row creation and the report engine are out of scope. |
| `_compute_show_taxable_supply_date` | `l10n_bg/models/account_move.py:8-12` | `showBgTaxableSupplyDate` | **Ported, verified**: BG non-entry moves that are draft or have a taxable supply date; non-BG and entries stay false. |
| `_compute_taxable_supply_date_placeholder` | `l10n_bg/models/account_move.py:14-18` | `bgTaxableSupplyDatePlaceholder` | **Ported**: `'Invoice Date'` for BG, `''` otherwise. The bg_BG translation is not ported. |
| `_get_accounting_date_source` | `l10n_bg/models/account_move.py:20-21` | `bgAccountingDateSource`, composed in `computeBgMoveDate` | **Ported, verified** by the lock-date test below: the BG taxable supply date wins, else invoice date or date. |
| `_get_invoice_currency_rate_date` | `l10n_bg/models/account_move.py:23-24` | `bgInvoiceCurrencyRateDate` | **Ported**: taxable supply date for BG, else invoice date or today. The currency conversion itself is out of scope. |
| `_get_default_currency_rate_date` | `l10n_bg/models/account_move.py:26-27` | `bgDefaultCurrencyRateDate` | **Ported**: taxable supply date for BG, else invoice date or create date. |
| `action_post` date adjustment on the BG source | `account/models/account_move.py:6362-6368`, `_get_accounting_date` :7557-7594 | `computeBgPostingDate` | **Ported, verified**: mirrors `l10n_bg/tests/test_taxable_supply_date_with_lock_dates.py`. The message text (`_get_lock_date_message`) is not ported, only its presence. |

The addon has no tax id / fiscal code validation, partner or company country
helper, export decision, or domain/context builder beyond these files, so
those categories have nothing to port. `demo/demo_company.xml` (demo partner,
bank, company and `try_loading`) and `i18n/bg.po` are out of scope: they are
ORM/demo data and runtime translation, not behavior.

## What is represented

The bundle is generated once from the pinned sources by
`generate/bundle.ts` and `generate/report.ts` and committed as
`lib/bundle.json` and `lib/report-bundle.json`; the generators never run in
tests, and the committed JSON is what ships.

- Ids are the raw chart-template ids: accounts and taxes already carry the
  `l10n_bg_` prefix, while tax groups and fiscal positions are bare (Odoo's
  loader resolves them in the `l10n_bg` module). References inside rows use
  the same raw names.
- Tax translations: `description` carries the bg_BG value from the CSV's
  `description@bg`; `name` and `invoice_label` have no translation column,
  so they are en_US only.
- Repartition tag names are split on `||` and whitespace-normalized, exactly
  like Odoo's `_get_tag_mapper` (`chart_template.py:1287-1332`). The 20 tag
  names are the union of every repartition line; the report reads exactly the
  same 20, so there is no report-only tag. The account CSV has no tag column
  values, so account tags come only from the report.
- Report `sequence` values are Odoo's XML `auto_sequence` counter
  (`convert.py:663-666`): the report is 10, the column 20, the lines 30-420.
  `hierarchyLevel` is `_compute_hierarchy_level` (`account_report.py:468-475`)
  with the three explicit XML zeros applied. `dateScope` defaults to
  `strict_range`; `figureType` stays null when the XML sets `eval="False"`.

### Formula references

`lib/formula.ts` ports the three reference readers:

| Formula engine | Odoo reader | Ported behavior |
| --- | --- | --- |
| `tax_tags` | `_get_tax_tags_domain` (`account_account_tag.py:87-95`) | Tag name is the formula with every leading `-` stripped; the sign is reported as `negated`. |
| `aggregation` | `_get_aggregation_terms_details` (`account_report.py:972-995`) | Spaces and parentheses removed, split on `+ - * /`, numeric constants dropped, `line_code.label` terms collected. |
| `account_codes` | `ACCOUNT_CODES_ENGINE_TERM_REGEX` (`account_report.py:27-35`) | Tokens split at each sign; sign, prefix, `\(excluded)` prefixes and D/C balance character read. |

## Status

| Area | Status |
| --- | --- |
| Template defaults and data bundle | **Ported as data**, counts and references pinned by `tests/bundle.test.ts` and `tests/template-defaults.test.ts` |
| Tax report structure and formulas | **Ported**, pinned by `tests/report.test.ts` |
| Taxable supply date decisions | **Ported**, `tests/taxable-supply-date.test.ts` mirrors the Odoo test |
| Fiscal position matching over BG data | **Ported**, `tests/fiscal-position.test.ts` |
| Database loading of any row | **Not built**: no Prisma loader in this package |
| Report engine (formula evaluation, rendering), PDF/XLSX export, UI | **Not built**: no engine consumes the structure |
| Odoo fields not set by the XML (active, availability, filter defaults, ...) | **Unknown**: left at the database default, no parity claimed |
| `aggregation_formula` shortcut inverse | **Unknown effective rows**: the shortcut is recorded verbatim on the line. Odoo's inverse creates a `balance` aggregation expression (`account_report.py:583-643`), but for BG_TR_19 the line already has non-balance expressions, so whether a third expression is created depends on ORM inverse order. |
| Foldability | The pure rule is `computeFoldability` (`account_report.py:490-502`); it is not stored per line because it depends on the shortcut question above. |
| Taxable supply date full flow | Pre/post move date and lock-date banner are ported; currency rate conversion, the message text, and the posting state machine are not. |

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-bg/tests/`:

- `bundle.test.ts`: 332 accounts, 3 groups, 25 taxes, 112 repartition lines,
  4 positions, 20 tags; representative account/tax/position rows; the nine
  inactive taxes; the tax tag union.
- `template-defaults.test.ts`: every default of `template_bg.py` and the
  three fail-closed cases (missing account, tax, country).
- `report.test.ts`: the record counts and engines, sequence and hierarchy
  values, verbatim formulas, subformulas, date scopes, figure types and
  references, plus the foldability rule.
- `formula.test.ts`: the three reference readers, including signs,
  exclusions and rejected formulas.
- `taxable-supply-date.test.ts`: the Odoo lock-date test matrix for
  `out_invoice` and `out_refund` (pre-post date, posted date, banner) plus the
  visibility, placeholder and currency-rate-date decisions.
- `fiscal-position.test.ts`: the four positions and the six matching cases.

Unknown or not implemented: ORM fields, compute/store wiring, recordset
iteration, multi-company context, translations, the account-move posting
machine, currency rates, report evaluation and every UI/PDF surface.

Evidence: `odoo-old/addons/l10n_bg` (models, data, tests),
`odoo-old/addons/account/models/{account_move,account_report,account_account_tag,chart_template}.py`,
`odoo-old/odoo/tools/convert.py`, `packages/addon-account`,
`packages/pkg-tax/fiscal-position.ts` and the tests under
`packages/addon-l10n-bg/tests/`.
