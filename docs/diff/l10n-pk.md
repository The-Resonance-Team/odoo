# Pakistan localization behavior

`packages/addon-l10n-pk` ports the pure part of Odoo 20's `l10n_pk` addon
(odoo-old @67611077d3ee). The public entry point is
`packages/addon-l10n-pk/index.ts`; the implementation is private under
`lib/`. There is no loader and no database write in this slice: the package
exposes the chart/tax bundle as typed data, the chart-template defaults, the
NTN/CNIC identifier validation and the e-invoicing onboarding decisions.
Recordsets, ORM fields, views, reports, demo data and the migration are not
ported, so no database or runtime behavior is claimed. The addon tier order
in `.dependency-cruiser.cjs` places `addon-l10n-pk` in tier 3 beside
`addon-account`, the addon it localizes.

## Method mapping

Status is per method, not general parity. "Ported, verified" means the listed
cases are checked against the Odoo method's values; "Gap" means part of the
behavior has nowhere to live in this repository's schema; "Out of scope" means
the behavior is ORM, UI, data loading or otherwise not pure.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_pk_template_data` | `l10n_pk/models/template_pk.py:9-13` | `pkChartTemplateDefaults().codeDigits` | **Ported, verified**: `'7'`. |
| `_get_pk_res_company` | `template_pk.py:15-45` | `pkChartTemplateDefaults().company` | **Ported, verified** as a field map under Prisma names: all 25 fields pinned by `tests/template-defaults.test.ts`, and every account, tax and country target resolves in the shipped bundle. Odoo keys it by `self.env.company.id`; the mapping targets the loaded company. **Gap**: `deferred_expense_account_id` and `deferred_revenue_account_id` have no column anywhere in the pinned schema, and `account_production_wip_account_id` lives on `CompanyStockAccount`, not `CompanyAccount`. |
| `_get_account_parent_xmlid` (PK branch) | `template_pk.py:47-52` | `pkAccountParentXmlid` | **Ported, verified**: `'12501'` maps to `l10n_pk_group_125` for template `pk`; any other PK prefix returns null exactly like the dict `.get` (no super fallback in that branch). The generic `super()` implementation for other templates is not ported (null means "the caller's generic logic decides"). |
| `_get_pk_account_account` | `template_pk.py:54-69` | `pkChartTemplateDefaults().accounts` | **Ported, verified**: 10 accounts and their target xmlids pinned. **Gap**: `asset_depreciation_account_id` and `asset_expense_account_id` have no column anywhere in the pinned schema; `account_stock_variation_id` exists on `AccountAccount`. |
| `account.tax.l10n_pk_is_further_tax` | `l10n_pk/models/account_tax.py:4-10` | `PK_TAXES[].isFurtherTax` | **Ported (data)**: the CSV value is carried for `pk_sales_tax_gst_ft_4`. **Gap**: the pinned `AccountTax` schema has no `l10n_pk_is_further_tax` column, so a loader could not store it. |
| `_eval_taxes_computation_prepare_product_values` | `account_tax.py:12-21` | `pkTaxProduct` | **Ported, verified** as the pure product-selection decision: a `product.template` whose `_fields` lack a referenced default value is replaced by `product_variant_id` (or kept when it has none). The tax-formula evaluation itself is `addon-account-tax-python`/`pkg-tax` and is not re-claimed. |
| `_get_onboarding_action_data` | `l10n_pk/models/account_journal.py:7-26` | `pkOnboardingDecision` | **Ported, verified** for the four branches (non-PK or missing module, activation offered, activation action missing, installed settings). The resulting action dicts and views are out of scope; the `super` branch is returned as a decision, not implemented. |
| `_compute_l10n_pk_iap_server_ip`, `_inverse_l10n_pk_iap_server_ip` | `l10n_pk/models/res_company.py:13-20` | `PK_IAP_ENDPOINT` only | **Out of scope**: `ir.config_parameter` storage and the compute/inverse. The endpoint value from `data/ir_config_data.xml:3-6` is exported as a constant. |
| `_get_iap_server_ip` | `res_company.py:22-28` | `pkIapEndpointHostname` | **Ported** the pure hostname extraction (`urlsplit(endpoint).hostname`); the `socket.gethostbyname` DNS lookup is network behavior and is **Out of scope**. |
| `_l10n_pk_edi_action_activate` | `res_company.py:30-41` | `pkEdiActivationAction` | **Ported, verified** for the returned client action (`reload` with the account settings action id). The module install is ORM work and is out of scope. |
| `action_refresh_l10n_pk_iap_server_ip` | `l10n_pk/models/res_config_settings.py:10-16` | `pkIapRefreshError` | **Ported** the pure error decision (no IP resolves to the exact `UserError` text). The write to the company is out of scope. |
| `base.pk.vat_label` | `l10n_pk/data/res_country_data.xml:4-6` | `PK_VAT_LABEL` | **Ported, verified**: `'Business Identification'` (asserted by `tests/test_l10n_pk_identifiers.py:17`). |
| `res.partner.check_vat_pk` | `odoo/addons/base/models/res_partner.py:55` and `:2186-2190` | `checkPkVat` | **Ported, verified** against every accepted and rejected value of `tests/test_l10n_pk_identifiers.py:18,21` plus the empty value. Odoo returns the empty VAT for empty input; the port returns false. |
| `pk_cn_validate` and the `PK_CN` metadata | `odoo/tools/partner_identifier_validation.py:19,83-88`; `odoo/tools/partner_identifiers.py:872-879` | `validatePkConsumerId`, `PK_CONSUMER_IDENTIFICATION`, `pkAdditionalIdentifiersMetadata` | **Ported, verified** against `tests/test_l10n_pk_identifiers.py:28-43`: `4210112345678` normalizes to `42101-1234567-8`, `12345` and `4210112345abc` are rejected as `invalid_format`, the metadata is offered for PK only and has no `display_optional` key. |
| `account.account`, `account.depreciation.model`, `account.tax.group`, `account.tax` CSV data | `l10n_pk/data/template/*.csv` | `PK_ACCOUNTS`, `PK_DEPRECIATION_MODELS`, `PK_TAX_GROUPS`, `PK_TAXES` | **Ported as data**, generated by `generate/bundle.ts` and pinned by `tests/bundle.test.ts`. The ORM loading (`try_loading`) is out of scope. |
| Tax report structure | none shipped in `l10n_pk` at this pin | none | **Out of scope**: the manifest loads no `account.report` data and there is no tax report XML, so there is no structure to port. The withholding report named in the manifest description belongs to `l10n_account_withholding_tax`. |
| Views | `views/account_tax_views.xml` | `isPkCountry` only | **Out of scope**: form view inheritance. The only domain-like expression, the `invisible="country_code != 'PK'"` modifier on the further-tax field (:9), is UI; its country predicate is available as `isPkCountry`. l10n_pk defines no other domain or context builder. |
| Demo data | `demo/res_partner_demo.xml`, `demo/demo_company.xml`, `demo/account_demo.py` | none | **Out of scope**: demo records, the withholding demo group removal, the demo invoices and their posting. |
| Migration 1.1 | `migrations/1.1/end-migrate_update_taxes.py` | none | **Out of scope**: chart reload through the ORM. |

## Chart and tax bundle

`lib/bundle.json` is generated once from the pinned CSV sources and typed by
`lib/bundle.ts`; nothing reads odoo-old at runtime. The counts below are
asserted by the generator and by `tests/bundle.test.ts`:

| Data | Rows |
| --- | --- |
| Account rows | 199 (46 group accounts, 151 chart accounts, 2 generic journal default accounts) |
| Depreciation models | 5 |
| Tax groups | 4 (all on `base.pk`) |
| Taxes | 13 (9 sale, 4 purchase; 11 percent, 2 code; 2 withholding, 1 further tax; 2 price-included) |
| Repartition lines | 52 (4 per tax; 26 tax lines carry an account) |

Faithful details pinned by the tests: the 3rd-schedule taxes keep the verbatim
code formula `quantity * (product.lst_price * 0.18) * (100 / 118)  # Inclusive
Factor` with `price_include_override` `tax_included` and `is_base_affected`
false; the withholding taxes keep their negative amounts (-5 and -10) and
their receivable-side accounts; the group accounts are inactive and the chart
accounts active, exactly as the CSV declares them; no `tax_scope`,
`amount_type` or boolean is invented where the CSV omits a column (Odoo's
`percent` default is applied to `amount_type`).

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-pk/tests/` (38 tests, 397
expects): the bundle counts and representative rows, every reference in the
bundle and in the template defaults, the chart-template field map, the
identifier accept/reject lists from Odoo's own test file, the PK_CN
normalization and country filtering, the four onboarding branches, the
activation action shape, the endpoint hostname parsing and the refresh error.

Unknown or not implemented:

- Any database row creation, `ExternalIdentifier` identity, idempotent replay
  or reload behavior: no loader exists in this slice.
- The runtime effect of applying the defaults to `CompanyAccount` /
  `AccountAccount` rows, and the fields with no schema column listed above.
- Tax computation of the code-based taxes (the formula is carried; the
  evaluator is another package).
- DNS resolution of the IAP endpoint and the IP write.
- Odoo translations: only the English source strings are carried.
- Views, reports, demo data, assets and the migration.

Evidence: `odoo-old/addons/l10n_pk/` (manifest, models, data, demo, views,
migration, `tests/test_l10n_pk_identifiers.py`),
`odoo-old/odoo/addons/base/models/res_partner.py`,
`odoo-old/odoo/tools/partner_identifier_validation.py`,
`odoo-old/odoo/tools/partner_identifiers.py`, and the tests under
`packages/addon-l10n-pk/tests/`.
