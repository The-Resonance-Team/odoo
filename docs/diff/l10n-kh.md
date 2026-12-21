# Cambodia localization behavior

`packages/addon-l10n-kh` ports the pure part of Odoo 20's `l10n_kh` addon
(odoo-old commit 67611077d3ee). The public entry point is
`packages/addon-l10n-kh/index.ts`; `lib/khqr.ts`, `lib/bank.ts`,
`lib/template-defaults.ts` and `lib/bundle.ts` stay private behind it.
The KHQR functions take plain partner-bank values, amount, currency and a
clock and return the EMVCo TLV payload or the message Odoo would raise;
recordsets, ORM fields, computes, the invoice view and QR image rendering are
not ported, so no database or endpoint behavior is claimed. The package
imports `@odoo/addon-account-qr-code-emv` through its entry point for the
shared EMVCo primitives and base checks, which is why it sits in addon tier 5
of `.dependency-cruiser.cjs`.

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's behavior by the tests under
`packages/addon-l10n-kh/tests/`; "Unknown" means no evidence.

## KHQR / Bakong bank behavior (`l10n_kh/models/res_bank.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `proxy_type` `selection_add` | `res_bank.py:12-18` | `KH_PROXY_TYPES` | **Ported as constants**: the two values are exported. The selection labels and the ORM field are not ported. |
| `l10n_kh_merchant_id` field | `res_bank.py:19` | `KhPartnerBank.merchantId` | **Ported as a value**: the field definition itself is ORM storage, out of scope. |
| `_check_kh_proxy` | `res_bank.py:21-30` | `checkKhProxy` | **Ported, verified** for the accepted types, an unsupported type, a missing/malformed/33-code-point identifier, the 32-code-point limit, Python's trailing-newline `$` match, the merchant-id requirement and non-KH accounts. Returns Odoo's `ValidationError` message; the ORM constraint trigger is not ported. The caller loops over records like Odoo's recordset. |
| `_get_qr_code_vals_list` | `res_bank.py:32-43` | `khQrCodeValsList` | **Ported, verified** for the tag-99 timestamp/expiry field, its position, the KH category code and merchant fields, and non-KH fallback. Odoo calls `time.time_ns()` twice; the rewrite takes one `nowMs`, which differs only across a millisecond boundary. |
| `_compute_display_qr_setting` | `res_bank.py:45-48` | `displayQrSetting` | **Ported, verified** for KH with and without the company QR flag and for non-KH (the base compute always sets false). The `company` context dependency is a passed argument. |
| `_get_emv_qr_code_names` | `res_bank.py:50-52` | `emvQrCodeName` | **Ported, verified** for KH (`KHQR Code`) and non-KH (undefined). The `_()` translation is not ported: the English source string is returned. |
| `_compute_country_proxy_keys` | `res_bank.py:54-58` | `countryProxyKeys` | **Ported, verified** for KH and non-KH. |
| `_get_merchant_account_info` | `res_bank.py:60-71` | `khMerchantAccountInfo` | **Ported, verified** for a solo account (tag 29), a corporate account (tag 30 with identifier, merchant id and bank name), another type and non-KH (the base `(None, None)` tuple). |
| `_get_additional_data_field` | `res_bank.py:73-76` | `khAdditionalDataField` | **Ported, verified** for KH and non-KH. |
| `_get_merchant_category_code` | `res_bank.py:78-81` | `khMerchantCategoryCode` | **Ported, verified** for KH (`0001`) and non-KH (`0000`). |
| `_get_error_messages_for_qr` | `res_bank.py:83-89` | `khQrErrorMessage` | **Ported, verified** for KHR, USD, a rejected currency, the base non-KH message and a non-EMV method. |
| `_check_for_qr_code_errors` | `res_bank.py:91-95` | `checkKhQrCode` | **Ported, verified** for a non-Bakong identifier type, the base missing-city and missing-value checks, a complete corporate account and a non-EMV method. |
| `_get_qr_vals` (EMV branch) | `account_qr_code_emv/models/res_bank.py:111-120` | `buildKhEmvQrPayload` | **Ported, verified** by two exact payload strings (solo KHR and corporate USD) with their CRC-16/CCITT-FALSE suffix. The non-EMV dispatch is not modelled. |

Unknown or not implemented:

- ORM fields, compute/store wiring, recordset iteration, access rules, company
  context and translations.
- The invoice-level `_generate_qr_code`, `display_qr_code`, silent-error
  handling, the QR image/report URL and rendering.
- Float stringification edge cases (for example scientific notation for very
  large amounts); the shared base package owns the EMV serialization.
- Multi-record constraint behavior: `checkKhProxy` decides one account at a
  time and the caller loops and raises.

## Chart template (`l10n_kh/models/template_kh.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_kh_template_data` | `template_kh.py:9-13` | `khChartTemplateDefaults().codeDigits` | **Ported**: `'5'`. |
| `_get_kh_res_company` | `template_kh.py:15-42` | `khChartTemplateDefaults().company` | **Ported as pure data**: all 22 field defaults with their xmlid or literal targets. Applying them to `res.company` is the caller's write, out of scope. |
| `_get_kh_account_journal` | `template_kh.py:44-53` | `khChartTemplateDefaults().journals` | **Ported as pure data** for the bank and cash journals. The `"Cash"` name keeps only the en_US msgid (km.po holds the Khmer translation, not ported). |

The mapping is fail-closed: `khChartTemplateDefaults` throws
`KhTemplateError('unknown_template_default_target')` when a referenced
account, tax or country is absent from the bundle it is given.

## Chart and tax data (`l10n_kh/data/template/*.csv`)

The CSVs are carried as generated data in `lib/bundle.json`, typed by
`lib/bundle.ts` and regenerated by `generate/bundle.ts`:

| Source | Rows | Representation |
| --- | --- | --- |
| `account.account-kh.csv` | 191 (85 inactive groups + 106 active accounts) | `KH_ACCOUNTS`: xmlid, parent, active, code, en/km name, account type, reconcile and non-trade flags |
| `account.fiscal.position-kh.csv` | 3 | `KH_FISCAL_POSITIONS`: sequence, en/km name, auto-apply, country |
| `account.tax.group-kh.csv` | 13 | `KH_TAX_GROUPS`: en name, country |
| `account.tax-kh.csv` | 47 taxes, 196 repartition lines | `KH_TAXES`: amounts, type of use, withholding flag, active, tax group, original-tax and fiscal-position links, repartition lines with account and tag names |

Status: **Ported as data**, counts asserted by the generator and pinned by
`tests/bundle.test.ts`; every cross-reference resolves inside the bundle.
The ORM loading of these templates (`account.chart.template`), the creation of
tax tags/accounts and the application to a company are **out of scope** here.
Empty CSV cells are kept as `null` and mean the Odoo field default applies;
the Khmer translation column suffixes are preserved literally (`km_KH` on
accounts and fiscal positions, the CSV's `kh` on tax descriptions).

## Nothing to port

The reference has no tax id or fiscal code validation, no partner or company
country helper beyond the `country_code == 'KH'` branches already mapped
above, no export decision and no domain/context builder. Those candidate
categories are empty rather than gaps. `_get_available_qr_methods` is not
overridden by l10n_kh either: its KH contribution is the `KHQR Code` name
exposed as `emvQrCodeName`, and the base method belongs to
`addon-account-qr-code-emv`.

## Out of scope

- `data/form_t7001.xml` and `data/form_wt003.xml`: the tax report structure
  (account.report, columns, lines and expressions) is not parsed or ported;
  reports are excluded from this wave.
- `views/res_bank_views.xml` and `views/res_config_settings_views.xml`: views.
- `demo/demo_company.xml`: demo data and its ORM loading.
- `i18n/`: translations.
- The `l10n_account_withholding_tax` dependency's behavior: the WHT taxes are
  carried as data, but the withholding module itself is not ported here.

Evidence: `odoo-old/addons/l10n_kh/` at commit 67611077d3ee,
`odoo-old/addons/account_qr_code_emv/models/res_bank.py`,
`packages/addon-account-qr-code-emv/` and the tests under
`packages/addon-l10n-kh/tests/`.
