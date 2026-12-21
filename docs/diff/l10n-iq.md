# Iraq localization behavior

`packages/addon-l10n-iq` ports the pure, DB-free part of Odoo 20's `l10n_iq`
addon: its chart-template defaults and the account/tax/tax-group template
data. The public entry point is `packages/addon-l10n-iq/index.ts`; the bundle
surface and helpers live under `lib/` and stay private. The ORM loading of the
CSV data, the company-default writes, views, reports and demo data are not
ported, so no database or endpoint behavior is claimed.

Odoo 20 reference: `odoo-old/addons/l10n_iq` at commit
`67611077d3ee3553491e6e6a8afe5d538dbeb7b`.

## Method mapping

Status is per item, not general parity. "Verified" means the listed cases are
checked in `packages/addon-l10n-iq/tests/` against values transcribed from the
Odoo source.

| Odoo 20 item | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_iq_template_data` (`code_digits`) | `l10n_iq/models/template_iq.py:9-13` | `iqChartTemplateDefaults().codeDigits` | **Ported, verified** as `'6'`. |
| `_get_iq_res_company` | `l10n_iq/models/template_iq.py:15-40` | `iqChartTemplateDefaults().company` | **Ported as a pure mapping, verified** for all 20 values (16 account refs, 1 country ref, 3 literal prefixes). The ORM write to `res.company` is a **Gap**: this slice has no loader. |
| `account.account` template rows | `l10n_iq/data/template/account.account-iq.csv` | `IQ_ACCOUNTS` | **Ported as data, verified** for 167 rows (30 `iq_group_*` groups, 137 leaves), parent integrity and representative codes/types/flags. The ORM load is **Out of scope**. |
| `account.tax.group` template rows | `l10n_iq/data/template/account.tax.group-iq.csv` | `IQ_TAX_GROUPS` | **Ported as data, verified** for all 6 groups and their `base.iq` country. The ORM load is **Out of scope**. |
| `account.tax` template rows and repartition lines | `l10n_iq/data/template/account.tax-iq.csv` | `IQ_TAXES` | **Ported as data, verified** for 5 percent taxes, 20 repartition lines, the negative withholding amounts and the repartition accounts. The ORM load is **Out of scope**. |
| Account-code padding to `code_digits` | `account/models/chart_template.py:548-553` (also `:462`) | `normalizeIqAccountCode`, `iqAccountCode` | **Ported, verified** for short active codes, codes at or over 6 characters (the IQ group ranges) and inactive rows. |
| Nested `parent_id` creation order | `account/models/chart_template.py:628-640` | `iqAccountClosure`, `iqTaxAccountClosure` | **Ported, verified** for parents-first ordering, de-duplication and an unknown requested xmlid. |
| Demo company data | `l10n_iq/demo/demo_company.xml` | none | **Out of scope** (demo records and the `try_loading` call). |
| Views and reports | none in `l10n_iq` | none | **Out of scope**; the addon ships no views or report definitions. |

## Data notes

The three `l10n_iq` CSVs are the whole accounting template. The account file
mixes plain parent groups (`1001`), leaf accounts (`100102`) and literal code
ranges used as group codes (`500600-500649`, `500650-500699`,
`500800-500849`, `500851-500899`). Odoo does not expand those ranges in
`l10n_iq`: they are ordinary code strings, and the bundle keeps them unchanged.

The tax file has no tag, children, original or fiscal-position values in
`l10n_iq`; every tax is a percent tax with four repartition lines (base and tax
for invoice, then base and tax for refund). The three sale taxes post their tax
lines to `iq_account_200902` (VAT Output); the two purchase withholding taxes
carry negative amounts and post to `iq_account_201001` (Withholding Tax
Payable).

## Verified versus unknown

Verified by `packages/addon-l10n-iq/tests/`:

- the bundle counts and every xmlid/parent/account reference;
- the exact `code_digits` and `res.company` default mapping;
- the fail-closed error when a default target is missing from the bundle;
- code padding rules and the parents-first closure.

Unknown or not implemented:

- the ORM chart loading itself: record creation, xmlid storage, company
  default writes, code collision recomputation and reload behavior;
- applying the `ar_001` translations to stored records;
- tax computation using these taxes (owned by `pkg-tax` and `addon-account`);
- the demo company and its `try_loading` call.

Evidence: `odoo-old/addons/l10n_iq/models/template_iq.py`,
`odoo-old/addons/l10n_iq/data/template/*.csv`,
`odoo-old/addons/account/models/chart_template.py`, and the tests under
`packages/addon-l10n-iq/tests/`.