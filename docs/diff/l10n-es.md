# Spain localization behavior

`packages/addon-l10n-es` ports the pure, DB-free behavior of Odoo 20's
`l10n_es` addon. The public entry point is `packages/addon-l10n-es/index.ts`;
the modules under `lib/` stay private. Plain values go in and plain values
come out: no ORM fields, computes, writes, record rules, chart loading or
report rendering are claimed. Odoo field names are cited in the doc comment of
each function; rewrite field names are the camelCase form of the Odoo
snake_case name.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are pinned by the package tests; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `split_vat` | `odoo/tools/business_data.py:34-73` | `splitVat` | **Ported**, verified for ES/BE prefixes, a default country, lowercase, separators and the `/ na NA` empty values. **Gap**: stdnum country-module normalization is not ported; the fallback clean/strip path is. |
| `_l10n_es_is_foreign` | `l10n_es/models/res_partner.py:71-73` | `isForeignPartner` | **Ported**, verified for Spain, another country, no country and the N/ESN prefixes. |
| `_l10n_es_has_identification` | `res_partner.py:75-82` | `hasPartnerIdentification` | **Ported**, verified for VAT and each of the four alternative documents. |
| `_l10n_es_freelancer` | `res_partner.py:84-91` | `isFreelancer` | **Ported**, verified for DNI, NIE, E-documents and CIF. Odoo returns the `re.fullmatch` object or False; this returns a boolean, which is all every caller uses. |
| `_l10n_es_get_additional_identifier_type` | `res_partner.py:93-106` | `additionalIdentifierType` | **Ported**, verified for every document alone, all four set, and the `NO_DISPONIBLE` fallback. |
| `_l10n_es_edi_get_partner_info` | `res_partner.py:108-135` | `ediPartnerInfo` | **Ported**, verified against every case of Odoo's `L10nESIdTypesTest`: NIF, error 1117, EU 02, EU without VAT falling through, the 03-06 priority, VAT fallback and no-country fallback. The EU country list is the `base.europe` data. |
| `_compute_is_company` (ES branch) | `res_partner.py:137-146` | `isCompanyForEsPartner` | **Ported branch**, verified with Odoo's three test partners plus no-VAT and non-ES inputs. Returns null when the ES branch does not apply so the base compute keeps its value; the base compute itself is not part of this package. |
| `_compute_available_additional_identifiers_metadata` | `res_partner.py:148-159` | `esAdditionalIdentifiersForCompany` | **Ported decision**, verified for an ES and a non-ES company. Partner metadata storage is not ported. |
| `_get_all_additional_identifiers_metadata` | `res_partner.py:161-187` | `ES_ADDITIONAL_IDENTIFIERS` | **Ported** for the four ES entries; the base entries (from `addon-base`) are not repeated here and the metadata is not stored. |
| `_compute_l10n_es_invoice_type_available` | `l10n_es/models/account_move.py:46-57` | `availableInvoiceTypes` | **Ported**, verified for every move type. Odoo joins with `','` into a Char field; this returns the list. |
| `_compute_l10n_es_invoice_type` | `account_move.py:58-129` | `computeInvoiceType` | **Ported**, verified for the posted guard, non-ES company, sale/purchase/refund/receipt/other branches, simplified partner, EU identification and amount-limit branches (including the currency rounding), REAGYP over DUA, and the unflattened vs flattened tax distinction. |
| `_l10n_es_refund_reason_selection` | `account_move.py:168-177` | `refundReasonSelection` | **Ported**; English source strings only, translations are not ported. |
| `l10n_es_invoice_type_selection` | `account_move.py:179-189` | `invoiceTypeSelection` | **Ported**, verified sorted by code. |
| `_l10n_es_is_dua` | `account_move.py:191-194` | `isDua` | **Ported**; the tax hierarchy is flattened by the caller. |
| `_reverse_moves` | `account_move.py:207-215` | `reverseInvoiceType` | **Ported** as the `setdefault` value only: R5 for F2/R5, R4 otherwise. The move copy/reversal plan is out of scope. |
| `_compute_l10n_es_regime_code` (move) | `account_move.py:141-166` | `computeMoveRegimeCodes` | **Ported**, verified for the posted guard (returns null = both fields untouched), the default code, per-line defaults, the 07/05/03/08 priority and code tie-break, and primary/additional selection. Tax hierarchy flattening is the caller's. |
| `_compute_l10n_es_available_regime_codes` (move) | `account_move.py:131-139` | `taxApplicability` + `regimeAvailableCodes` | **Ported pieces**; the composition (purchase vs sale, join to a Char) is left to the caller. |
| `_l10n_es_get_tax_applicability` | `account_move.py:201-205` | `taxApplicability` | **Ported**, verified for the first main tax, a non-main tax first, unset applicability and no tax. |
| `_l10n_es_get_main_tax_types` | `l10n_es/models/account_tax.py:85-86` | `MAIN_TAX_TYPES` | **Ported** as a set. |
| `_l10n_es_get_sujeto_tax_types` | `account_tax.py:81-82` | `SUJETO_TAX_TYPES` | **Ported**. |
| `_l10n_es_get_applicability` | `account_tax.py:88-95` | `taxApplicability` | **Ported**, shared with the move helper (the move delegates to the tax method). |
| `_l10n_es_regime_code_labels` | `account_tax.py:104-137` | `REGIME_CODE_LABELS` | **Ported** as data; English strings only. |
| `_l10n_es_regime_code_aeat` | `account_tax.py:139-142` | `regimeCodeAeat` | **Ported**, verified for a suffixed code, a plain code and unset. |
| `_l10n_es_regime_code_selection` | `account_tax.py:144-145` | `regimeCodeSelection` | **Ported**, verified sorted by label with Python's code-point order. |
| `_l10n_es_regime_get_available_codes` / tax `_compute_l10n_es_available_regime_codes` | `account_tax.py:147-156` | `regimeAvailableCodes` | **Ported** as the catalog decision; the tax record's use/applicability read is the caller's. |
| tax `_compute_l10n_es_regime_code` | `account_tax.py:159-163` | `validTaxRegimeCode` | **Ported**, verified for a valid, invalid and unset code. |
| `_l10n_es_special_vat_regime_codes` | `l10n_es/models/res_company.py:32-39` | `SPECIAL_VAT_REGIME_CODES` | **Ported** as data; the '01' fallback is `DEFAULT_REGIME_CODE`. |
| `_l10n_es_regime_available_codes` (company) | `res_company.py:41-52` | `regimeAvailableCodes` | **Ported**, verified for sale/purchase, IGIC sale, other applicability and unknown use. The EDI overrides that extend it are not in this package. |
| `_l10n_es_is_canary` | `res_company.py:61-63` | `isCanaryState` | **Ported**, verified for GC/TF, mainland, Ceuta/Melilla and no state. |
| `_l10n_es_archive_taxes_by_state` | `res_company.py:65-105` | `canaryTaxSwitchPlan` | **Ported decision**: the active flags per regime and the default sale/purchase tax xmlids. The record writes, tax search and xmlid resolution are out of scope. |
| `_l10n_es_apply_fiscal_positions_by_state` | `res_company.py:107-131` | `fiscalPositionAutoApplyPlan` | **Ported decision**: auto_apply per xmlid; Odoo skips missing refs, so the caller resolves each key. |
| `_l10n_es_get_pos_edi_mode` | `res_company.py:54-59` | - | **Out of scope**: the base addon always returns False and the EDI modules (not ported) override it. |
| `res.company.write` trigger | `res_company.py:24-30` | - | **Out of scope**: an ORM write hook; the two plans it calls are ported. |
| `_get_es_common_template_data`, `_get_es_*_template_data` | `template_es_common.py:10-15`, `template_es_full.py:10-14`, `template_es_pymes.py:10-15`, `template_es_assec.py:10-15`, `template_es_coop_*.py:9-13` | `ES_CHART_TEMPLATES`, `esChartParentChain` | **Ported** as data, verified for all six charts and the cooperative parent chain. |
| `_get_es_common_res_company` and the per-chart `_get_es_*_res_company` | `template_es_common.py:17-42`, `template_es_full.py:17-28`, `template_es_pymes.py:18-28`, `template_es_assec.py:18-27`, `template_es_coop_*.py:16-26` | `esChartTemplateDefaults` | **Ported** as data, verified for the 21 common company defaults and the five identical chart overrides. The loader that writes the rows is out of scope. |
| `_get_es_common_account_journal` | `template_es_common.py:45-51` | `ES_COMMON_JOURNAL_DEFAULTS` | **Ported** as data. |
| `_get_es_common_account_account`, `_get_es_full_account_account` | `template_es_common.py:53-127`, `template_es_full.py:30-36` | `esChartAccountDefaults` | **Ported** as data, verified for all 18 common accounts, account 310's stock fields and the complete chart's account 204. |
| `_post_load_data` | `template_es_common.py:129-134` | - | **Out of scope**: a loader hook; the two company plans it calls are ported. |
| `res_config_settings` fields and `set_values` | `l10n_es/models/res_config_settings.py` | - | **Out of scope**: a transient settings model, a view and a raw SQL column creation. |

## Out of scope data

- The chart CSV rows (`account.account`, `account.tax`, `account.tax.group`,
  `account.fiscal.position`, depreciation models) are data loading handled by
  the ledger; only the template defaults that wire them are ported here.
- The tax report XMLs (`mod111`, `mod115`, `mod130`, `mod303`, `mod390`,
  `mod420`) and their `account.report` structure are report data loaded by the
  ORM. No report engine consumes them in this repo, so no structure is
  claimed; see the module manifest for the list.
- Views, the demo data, migrations, upgrades and the `account_edi_ubl_cii`
  dependency are out of scope.

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-es/tests/`: the Odoo
`L10nESTest` is_company cases, every case of `L10nESIdTypesTest`, both
invoice-type catalogs, all branches of the invoice-type compute, the
regime-code priority and defaults, the six chart templates and their merged
defaults, and the Canary tax/fiscal-position plans.

Unknown or not claimed:

- ORM storage, computes, inverses, constraints, write hooks, record rules,
  multi-record iteration, company context and translations.
- The chart loader, its xmlid resolution and the actual tax/account rows.
- EDI-specific regime-code extensions (SII, TicketBAI, Veri*factu) and the
  POS EDI mode, which live in unported modules.
- The stdnum VAT normalization used by `split_vat`.
- Tax report structure and report engine behavior.

Evidence: `odoo-old/addons/l10n_es/models/` and
`odoo-old/addons/l10n_es/tests/test_res_partner.py` at the pinned Odoo 20
checkout, `odoo/tools/business_data.py`, `odoo/addons/base/data/res_country_data.xml`
(the EU group), and the tests under `packages/addon-l10n-es/tests/`.
