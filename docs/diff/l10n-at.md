# Austria localization behavior

`packages/addon-l10n-at` ports the pure behavior of Odoo 20's `l10n_at`
addon (version 3.2.1). The public entry point is `packages/addon-l10n-at/index.ts`;
everything under `lib/` is private. The addon has three model methods and a
set of data files; there is no UID/VAT validation, partner country helper or
UVA/XML export code in it at this pin, so none is claimed. UID handling is
limited to the fiscal positions (`vat_required`, the "National + EU (ohne
UID)" position), and the U1/U30 tax report structure is the only return
structure.

The package declares **no addon tier** in `.dependency-cruiser.cjs`: it
imports no other addon (only its own `lib/`), so there is no tier order to
enforce. `bun install` registered it as a workspace package in `bun.lock`.
There is no root `tsconfig.json` and no project references in this repo, so
nothing else requires registration.

## Chart template defaults

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_at_template_data` | `l10n_at/models/template_at.py:9-14` | `atChartTemplateDefaults().visible`, `.codeDigits` | **Ported, verified** for `visible: true` and `code_digits: '4'`. |
| `_get_at_res_company` | `template_at.py:16-39` | `atChartTemplateDefaults().company` and `.companyAccount` | **Ported, verified** for all 18 fields. Keys are Prisma field names; `paperformatId` and `externalReportLayoutId` are columns of `Company`, the other 16 of the `CompanyAccount` sidecar. `l10n_din5008` view/paperformat refs are recorded but not checked (another addon owns them). Odoo keys the mapping by `self.env.company.id`; the rewrite targets the loaded company. Applying the mapping to rows is not ported. |
| `_get_at_account_account` | `template_at.py:48-55` | `atChartTemplateDefaults().accounts` | **Ported, verified** for `chart_at_template_1600` (`account_stock_expense_id` 5010, `account_stock_variation_id` 5880). |
| `_setup_utility_bank_accounts` | `template_at.py:41-46` | `atUtilityBankAccountTagPlan` | **Ported, verified** for the tag sets: suspense gets external code 2300 and ABIV, transfer gets external code 2885 and ABIV, and other template codes return null. The ORM assignment to `company.account_journal_suspense_account_id` / `transfer_account_id` is not ported. Recordset union order is not reproduced. |
| `_prepare_liquidity_account_vals` | `l10n_at/models/account_journal.py:9-22` | `atLiquidityAccountTagPlan` | **Ported, verified** for an AT fiscal country (two `Command.link` entries, ABIV then external code 2300) and for non-AT/unknown country (no change). The `super()` account values and the actual account creation are not ported. |
| 3.2 `post-migrate` tag swap | `l10n_at/migrations/3.2/post-migrate.py:8-19` | `pcviiiReplacementPlan` | **Ported** as the pure decision (unlink PCVIII, link PCVIII3; null when either xmlid is missing, matching `raise_if_not_found=False`). The write on `account.account` is not ported. |

Fail-closed: every account, tax and `base.at` target of the defaults is checked
against the Austrian bundle; an unknown target throws `AtLoadError` with code
`unknown_template_default_target`. The tag plans check their five tag xmlids
and throw `unknown_tag_reference` instead of producing a dangling reference.

## Chart data bundle

The CSVs and the tag XML are carried as generated data in
`lib/bundle.json`, typed by `lib/bundle.ts`; the one-off
`generate/bundle.ts` reads the pinned source and asserts every count.

| Source | Records | Rewrite representation | Status |
| --- | --- | --- | --- |
| `data/template/account.account-at.csv` | 238 accounts | `AT_ACCOUNTS` (name en/de, code, reconcile, non-trade, type, tag xmlids) | **Ported data**; ORM loading is out of scope. |
| `data/template/account.tax-at.csv` | 61 taxes, 258 repartition lines, 254 tag references, 103 fiscal-position links, 12 original-tax links | `AT_TAXES` (name/description/invoice label, sequence, use, scope, amount, amount type, active, group, fiscal positions, originals, legal notes, repartition lines) | **Ported data**; the two taxes without template lines are flagged because Odoo adds four default repartition lines at load. ORM loading and tag dereferencing are out of scope. |
| `data/template/account.tax.group-at.csv` | 7 groups | `AT_TAX_GROUPS` | **Ported data**. |
| `data/template/account.fiscal.position-at.csv` | 4 positions, 9 account mappings | `AT_FISCAL_POSITIONS` | **Ported data**; `account.europe_vat` is an account module country group, recorded not created. |
| `data/account_account_tag.xml` | 81 tags | first 81 rows of `AT_TAGS` | **Ported data** (name, applicability, color, country). |
| `data/account.account.tag.csv` | 950 tags | remaining rows of `AT_TAGS` | **Ported data** (no color column). The KZ tax tags are not here: Odoo creates them from the report expressions (`account/models/account_report.py:807-824`). |

Evidence: `packages/addon-l10n-at/tests/bundle.test.ts` pins the counts, the
seven tax groups, the four fiscal positions with their mappings, one full tax
with its repartition lines, one full account, and the cross-references: every
`l10n_at` account tag exists (only `account.account_tag_financing` and
`account.account_tag_operating` are external), every tax group/fiscal
position/original tax/repartition account exists, and all 55 distinct tax
repartition tag names are either declared tags or tags the report creates.

## U1/U30 tax report structure

`lib/report-bundle.json`, typed by `AT_TAX_REPORT` and `AT_REPORT_COUNTS` in
`lib/report.ts`, carries the structure of
`data/account_tax_report_data.xml`: 1 `account.report`, 2 columns, 63 lines
and 72 expressions (61 `tax_tags`, 11 `aggregation`, no `account_codes`).

| Area | Status |
| --- | --- |
| XML structure, names, codes, hierarchy, aggregation formulas | **Ported**, counts pinned by `tests/report.test.ts` |
| Sequence | **Ported**: Odoo's XML-loader `auto_sequence` counter (`odoo/tools/convert.py:628,662-666`), including the four explicit values |
| `hierarchy_level` | **Ported**: `_compute_hierarchy_level` (`account_report.py:469-477`) |
| `foldability` | **Unknown**: recorded as `_compute_foldability`'s result on the complete data (`account_report.py:489-502`), but its declared dependency is `create_date`, so the value stored during an XML load may differ. No live Odoo capture exists. |
| Report engine (formula evaluation, rendering), PDF/XLSX export, UI | **Not built / out of scope** |
| Fields the XML does not set (active, availability, figure types, ...) | **Unknown**: left at the database default, no parity claimed |

The report references `account.generic_tax_report` and `base.at`; both are
recorded as refs, not resolved. Every aggregation formula's line code is
checked at generation time and by `tests/report.test.ts` (34 distinct codes
referenced).

## Out of scope

ORM loading of the data files, views, menus, assets, PDF/XML exports, i18n
catalogues, demo data and the 3.2 migration's database write are not ported.
The addon ships no UID/VAT validator and no partner/company country helper, so
those generic localization concerns have no Austria-specific behavior here.

## Evidence

- Reference: `odoo-old/addons/l10n_at` at commit 67611077d3ee (manifest,
  models, data, migrations).
- `packages/addon-l10n-at/tests/`: 36 tests, 1524 expects, all passing.
- `bun check` in the package: no type errors.
