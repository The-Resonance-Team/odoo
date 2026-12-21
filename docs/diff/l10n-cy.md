# Cyprus localization behavior

`packages/addon-l10n-cy` ports the pure part of Odoo 20's `l10n_cy`. In the
pinned source the addon is chart data plus one `AbstractModel`
(`models/template_cy.py`); it adds no database model, endpoint or service of
its own. The package's public entry point is `packages/addon-l10n-cy/index.ts`;
`lib/` stays private.

What is exposed:

- `cyChartTemplateDefaults` — the chart-template defaults as pure data.
- `CY_ACCOUNTS`, `CY_TAX_GROUPS`, `CY_FISCAL_POSITIONS`, `CY_TAXES`,
  `CY_TAG_NAMES`, `CY_COUNTS` — the chart/tax bundle typed by `lib/bundle.ts`.
- `CY_TAX_REPORT`, `CY_REPORT_COUNTS` — the VAT report structure typed by
  `lib/report.ts`.

## Chart template defaults

Status is per method, not general parity. The package has no ORM, so the
mapping keeps Odoo's field names and xmlid references; no Prisma field mapping
is claimed.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_cy_template_data` | `l10n_cy/models/template_cy.py:8-12` | `cyChartTemplateDefaults().codeDigits` | **Ported, verified**: `code_digits` is `'4'`. |
| `_get_cy_res_company` | `l10n_cy/models/template_cy.py:14-33` | `cyChartTemplateDefaults().company` | **Ported as pure data, verified**: 14 fields (3 code prefixes, 2 taxes, 8 accounts, the fiscal country) and every xmlid target resolves in the CY bundle. The `res.company` write, its delayed second pass and `self.env.company` keying are not ported. |
| `_get_cy_account_account` | `l10n_cy/models/template_cy.py:35-41` | `cyChartTemplateDefaults().accounts` | **Ported as pure data, verified**: `cy_1020.account_stock_variation_id -> cy_5000`; the `account.account` write is not ported. |

A default pointing at a record the bundle does not define fails closed with
`CyTemplateDefaultError` code `unknown_template_default_target`.

## Chart data

Generated from the four template CSVs by `generate/bundle.ts` into
`lib/bundle.json` (generated data, not linted source).

| Source | Rows | Rewrite representation |
| --- | --- | --- |
| `data/template/account.account-cy.csv` | 170 accounts | `CY_ACCOUNTS`: xmlid, translated name (en/el/tr), code, account type, reconcile, non-trade |
| `data/template/account.tax.group-cy.csv` | 5 groups | `CY_TAX_GROUPS`: all `country_id base.cy` |
| `data/template/account.fiscal.position-cy.csv` | 5 positions | `CY_FISCAL_POSITIONS`: sequence, name, auto-apply, VAT required, country/group |
| `data/template/account.tax-cy.csv` | 29 taxes | `CY_TAXES`: 29 percent leaves, 124 repartition lines, 11 distinct tag names, 48 alternative links, 49 fiscal-position links |

Every tax reference (tax group, original tax, fiscal position) and every
repartition account resolves inside the bundle; the generator asserts it. The
fiscal-position `account_ids/account_src_id`/`account_dest_id` columns are
empty on all 5 rows, and `tax_group_id` is set on every tax.

Status: **Ported** as typed data with the counts pinned by
`tests/bundle.test.ts`. Odoo's `_parse_csv` ORM loading, tax tag creation,
record identity and reload semantics are **out of scope** here; a package that
writes them would own that mapping.

## VAT tax report structure

Generated from `data/account_tax_report_data.xml` by `generate/report.ts`
into `lib/report-bundle.json`.

| XML records | Count | Rewrite representation |
| --- | --- | --- |
| `account.report` | 1 | `CY_TAX_REPORT` header (`tax_report`, country `base.cy`, root `account.generic_tax_report`, `allow_foreign_vat`, availability `country`) |
| `account.report.column` | 1 | `columns`: Balance, expression label `balance`, figure type `monetary` (Odoo default) |
| `account.report.line` | 13 | `lines`: code, translated name, hierarchy level, sequence, foldability |
| `account.report.expression` | 15 | 11 `tax_tags`, 3 `aggregation`, 1 `external`; verbatim formula plus what it reads |

The XML sets no sequence: the recorded values are Odoo's XML-loader
`auto_sequence` counter (report 10, column 20, lines 30-150). Foldability is
`_compute_foldability` for this report (4 `never_unfolded`, 9
`always_unfolded`). The 11 distinct tax tag references are exactly the 11 tag
names the tax CSV loads, and every aggregation reference is a report line code.

Status: **Ported** structure, counts pinned by `tests/report.test.ts`.
**Unknown / not built**: the report engine (formula evaluation, rendering),
PDF/XLSX export, UI, and the ORM loading of the report rows.

## Not present in l10n_cy

These categories have no source behavior in this addon, so nothing is ported:

- Tax id / fiscal code validation: `l10n_cy` has no validator. The demo
  partner's `CY10259033P` (`demo/demo_company.xml`) is demo data, and VAT
  number validation belongs to the base/account layers.
- Partner/company country helpers beyond the fiscal-country template default.
- Export decisions: the manifest depends on `account_edi_ubl_cii`, but the
  addon adds no EDI code, format selection or export override.
- Domain/context builders: no model method builds a domain or context.

Also **out of scope**: the CSV/XML ORM loading, `try_loading`, views, the
"Cyprus" report menu (`data/menuitem_data.xml`), the demo company and bank
account, i18n files, and tax report rendering.

## Verified versus unknown

Verified by `packages/addon-l10n-cy/tests/`: the pinned counts, xmlid
uniqueness and `cy_<code>` account identity, repartition/tag/account
resolution, the 19% goods tax lines, tax group and fiscal position values, the
exempt tax alternatives, translated fields, every template default and its
fail-closed targets, the report sequences, foldability, verbatim formulas and
formula references.

Unknown or not implemented: ORM writes and their order, record identity and
reload behavior, the chart loading entry point, tag creation, report
evaluation and rendering, and translation resolution at runtime (the bundle
keeps the CSV columns only).

Evidence: `odoo-old/addons/l10n_cy/__manifest__.py`,
`odoo-old/addons/l10n_cy/models/template_cy.py`,
`odoo-old/addons/l10n_cy/data/template/*.csv`,
`odoo-old/addons/l10n_cy/data/account_tax_report_data.xml`,
`odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/account/models/account_report.py`, and the tests under
`packages/addon-l10n-cy/tests/`.
