# Guatemala localization behavior

`packages/addon-l10n-gt` ports the pure, DB-free parts of Odoo 20's
`l10n_gt`. The public entry point is `packages/addon-l10n-gt/index.ts`;
`lib/` stays private. The addon is small: a chart template, a CUI validator,
partner identifier metadata and chart data CSVs. It has no tax report XML,
no fiscal positions, no views and no report code, so those areas have nothing
to port.

Status is per item, not general parity. "Verified" means the listed cases are
checked against the Odoo source by `packages/addon-l10n-gt/tests/`.

## Method mapping

| Odoo 20 item | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `GT_CUI_RE` | `l10n_gt/tools/partner_identifiers.py:11` | `GT_CUI_RE` | **Ported**, same pattern for 9-13 characters. |
| `gt_cui_validate` | `l10n_gt/tools/partner_identifiers.py:14-22` | `validateGtCui`, `isValidGtCui` | **Ported, verified** for a normalized CUI, whitespace/hyphen stripping, the `K` check character, the metadata placeholder, bad shapes and bad check digits. The stdnum `InvalidFormat`/`InvalidChecksum` classes become `GtError` codes `invalid_format`/`invalid_checksum`; Odoo's own `_validate_identifier` catches any exception, so the distinction is preserved but not depended on. |
| `GT_ADDITIONAL_IDENTIFIERS_METADATA` | `l10n_gt/tools/partner_identifiers.py:25-34` | `GT_ADDITIONAL_IDENTIFIERS_METADATA` | **Ported**. `label`/`help` carry the English source strings: the `LazyTranslate` wrapper (:8, :27-28) and the actual translations are not ported. |
| `_get_all_additional_identifiers_metadata` | `l10n_gt/models/res_partner.py:10-12` | `mergeGtAdditionalIdentifiersMetadata` | **Ported, verified**: the GT map is merged last, so a base `GT_CUI` entry is replaced wholesale, not field by field. |
| `_get_portal_additional_identifiers_whitelist` | `l10n_gt/models/res_partner.py:14-19` | `gtPortalAdditionalIdentifiersWhitelist` | **Ported, verified** for both countries GT, either one alone, missing values and a non-empty base set. Odoo mutates the fresh set returned by `super()` (base contract `account/models/partner.py:840-845`); the port returns a new set. `company.account_fiscal_country_id` lives on the CompanyAccount sidecar in this schema, so the caller passes its code. |
| `_get_gt_template_data` | `l10n_gt/models/template_gt.py:9-13` | `gtChartTemplateDefaults().codeDigits` | **Ported**, value `'9'`. |
| `_get_gt_res_company` | `l10n_gt/models/template_gt.py:15-41` | `gtChartTemplateDefaults().company` | **Ported as pure data**, all 21 fields with their xmlid targets and a fail-closed target check. See the schema note below. |
| `_get_gt_account_account` | `l10n_gt/models/template_gt.py:43-58` | `gtChartTemplateDefaults().accounts` | **Ported as pure data**, all 10 account rows. `assetDepreciationAccountId` and `assetExpenseAccountId` have no column in the pinned schema; `accountStockExpenseId` and `accountStockVariationId` are AccountAccount columns. |
| Chart data CSVs | `l10n_gt/data/template/*.csv` | `GT_ACCOUNTS`, `GT_TAXES`, `GT_TAX_GROUPS`, `GT_DEPRECIATION_MODELS` | **Ported as data**: 89 accounts, 4 taxes with 16 repartition lines, 3 tax groups, 5 depreciation models. Counts and cross-references are asserted by the generator and pinned by tests. |
| `res.city` data | `l10n_gt/data/res.city.csv` | — | **Not ported**: 331 Guatemalan city rows are country master data the chart never references, and loading them is ORM data work. Same rule as the US counties/cities. |
| Demo company | `l10n_gt/demo/demo_company.xml` | — | **Out of scope**: demo data. |
| `try_loading`, ORM field wiring, views, menus | `l10n_gt/__manifest__.py`, `demo_company.xml` function calls | — | **Out of scope**: no loader is ported; the package only exposes data and decisions. |

## Chart template defaults and the schema

The defaults are a tagged mapping (`literal` or `ref`) keyed by Prisma field
names, the same shape as `addon-l10n-vn`'s template defaults. Odoo writes
these to `res.company`; in this schema they are spread over sidecars:

| Default group | Schema location |
| --- | --- |
| prefixes, receivable/payable, income/expense, POS receivable, currency exchange, discount allocations, sale/purchase tax, stock valuation, fiscal country | `CompanyAccount` |
| `downpaymentAccountId` | `CompanySale` |
| `accountProductionWipAccountId`, `accountProductionWipOverheadAccountId` | `CompanyStockAccount` |
| `deferredExpenseAccountId`, `deferredRevenueAccountId` | no column anywhere in the pinned schema |

## Verified versus unknown

Verified by the tests: the CUI check digit for both `0-9` and `K`, the exact
normalization, both metadata merge behaviors, every portal whitelist branch,
the complete template-default mapping, every bundle count and every bundle
cross-reference.

Unknown or not implemented:

- ORM writes, chart loading, record creation, translations and sidecar
  assignment: no loader is ported, so no database behavior is claimed.
- Whether Odoo's `try_loading` would accept the mapping in full: the two
  deferred fields and the asset fields have no storage here.
- Non-ASCII whitespace equivalence between Python's `\s` and JavaScript's
  `\s` in CUI normalization (common whitespace agrees; exotic code points are
  not vector-tested).

Evidence: `odoo-old/addons/l10n_gt` at commit 67611077d3ee and the tests under
`packages/addon-l10n-gt/tests/`.
