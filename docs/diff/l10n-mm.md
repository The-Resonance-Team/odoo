# Myanmar localization behavior

`packages/addon-l10n-mm` ports the pure part of Odoo 20's `l10n_mm` addon.
The public entry point is `packages/addon-l10n-mm/index.ts`; `lib/mmqr.ts`
(MMQR overrides), `lib/template-defaults.ts` (chart-template defaults),
`lib/bundle.ts` (typed data surface) and `lib/errors.ts` stay private.
Recordsets, ORM fields, views, reports and the data loader are not ported, so
no database or endpoint behavior is claimed.

## MMQR (EMVCo) payload

Source: `l10n_mm/models/res_bank.py` (Odoo 20 @ 67611077d3ee), on top of
`account_qr_code_emv/models/res_bank.py`. The base EMVCo assembly
(`_serialize`, `_get_crc16`, the base `_get_qr_code_vals_list` and
`_check_for_qr_code_errors`) is imported from `@odoo/addon-account-qr-code-emv`
through its entry point instead of being duplicated. Its own ledger is
[Account QR code EMV](account-qr-code-emv.md).

### Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's output; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_check_mm_proxy` | `l10n_mm/models/res_bank.py:31-43` | `checkMmProxy` | **Ported, verified** for the merchant id type, `none`, unset, an unsupported type, a non-digit id, a 15-digit id, a 26-digit terminal id, a 25-digit one and a non-MM account. Returns Odoo's `ValidationError` message instead of raising; the ORM constraint trigger is not ported. `str.isdigit()` is approximated with `\p{Nd}` (see the gaps). |
| `_get_emv_qr_code_names` | `l10n_mm/models/res_bank.py:45-47` | `emvQrCodeName` | **Ported, verified** for MM (`MMQR Code`), another country and unset. The `_()` translation is not ported: the English source string is returned. |
| `_compute_country_proxy_keys` | `l10n_mm/models/res_bank.py:49-53` | `countryProxyKeys` | **Ported, verified** for MM and non-MM (the base compute sets `''`). |
| `_compute_display_qr_setting` | `l10n_mm/models/res_bank.py:55-59` | `displayQrSetting` | **Ported, verified** for MM and non-MM. The `company` context dependency is not modelled. |
| `_get_merchant_account_info` | `l10n_mm/models/res_bank.py:61-72` | internal `merchantAccountInfo`, through `mmQrCodeValsList`/`buildMmEmvQrPayload` | **Ported, verified** by the whole Odoo payload vector: tag 26, GUID, first 15 of the 16 merchant id digits and the `000000` terminal fallback. |
| `_get_additional_data_field` | `l10n_mm/models/res_bank.py:74-77` | internal `additionalDataField`, through `mmQrCodeValsList`/`buildMmEmvQrPayload` | **Ported, verified** for the reference label (sub-tag 05) and its 25-code-point cap. |
| `_get_qr_code_vals_list` | `l10n_mm/models/res_bank.py:79-89` and `account_qr_code_emv/models/res_bank.py:87-111` | `mmQrCodeValsList` | **Ported, verified** for the tag order, tag 64 only for MM, the city fallback, an empty city and a zero amount. |
| `_get_error_messages_for_qr` | `l10n_mm/models/res_bank.py:91-97` | `mmQrErrorMessage` | **Ported, verified** for a non-MMK currency, MMK, and delegation of a non-MM account to the base message. |
| `_check_for_qr_code_errors` | `l10n_mm/models/res_bank.py:99-106` | `checkMmQrCode` | **Ported, verified** for the MM proxy-type check, the missing Myanmar merchant name, the base missing city and missing identifier value, a valid account and a non-EMV method. |

### Verified versus unknown

Verified by `packages/addon-l10n-mm/tests/mmqr.test.ts`: the whole payload
string from `test_emv_qr_vals`, including its CRC `5B15`; the 15-digit
merchant id slice; the terminal and city fallbacks; the 25-character reference
cap; the optional tag 64 sub-fields; zero-amount omission; structured-over-free
communication; every message reachable in the MM branches; and the constraint
messages.

Unknown or not implemented:

- ORM fields, compute/store wiring, recordset iteration, access rules, company
  context and runtime translations.
- The invoice-level `_generate_qr_code`, `display_qr_code`, silent-error
  handling, the QR image/report URL and rendering.
- `str.isdigit()` exactness: `\p{Nd}` accepts every decimal digit (including
  the Myanmar digits Python accepts) but not Python's extra Numeric_Type=Digit
  characters such as superscripts. The terminal-id `re \d` is exact with
  `\p{Nd}`.
- Multi-record constraint behavior: `checkMmProxy` decides one account at a
  time and the caller loops and raises.
- `res.partner.bank.company_qr_code` (base `_compute_company_qr_code`) is not
  part of this package; it belongs to the account QR port.

## Chart-template defaults

`mmChartTemplateDefaults` maps `l10n_mm/models/template_mm.py` to data, keyed
by the Prisma field names of the CompanyAccount/AccountAccount/AccountJournal
rows a loader would write.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_mm_template_data` | `template_mm.py:9-13` | `mmChartTemplateDefaults().codeDigits` | **Ported**: `'4'`. |
| `_get_mm_res_company` | `template_mm.py:15-43` | `mmChartTemplateDefaults().company` | **Ported** for the 24 defaults as xmlid references. `deferred_revenue_account_id` and `deferred_expense_account_id` have no column in the pinned schema (**Gap**, recorded by the value, not written by any loader). |
| `_get_mm_account_journal` | `template_mm.py:45-49` | `mmChartTemplateDefaults().journals.bank` | **Ported**: the bank journal's default account is `l10n_mm_account_1030`. |
| `_get_mm_account_account` | `template_mm.py:51-58` | `mmChartTemplateDefaults().accounts.l10n_mm_account_1305` | **Ported**: stock expense `5000`, stock variation `5100`. |
| chart-template loading | `account/models/chart_template.py` | none | **Out of scope**: no loader, resolution or write path is ported in this wave. |

Every target is checked against the bundle and fails closed with
`MmLoadError('unknown_template_default_target')` when missing, as in the
other localization packages.

## Chart and tax data bundle

`lib/bundle.json` carries the three template CSV files as typed data
(`MM_ACCOUNTS`, `MM_TAX_GROUPS`, `MM_TAXES`, `MM_COUNTS`,
`MM_PROVENANCE`).

| Odoo 20 data | Rows | Rewrite representation |
| --- | --- | --- |
| `data/template/account.account-mm.csv` | 131 accounts | `MM_ACCOUNTS`: xmlid, parent, active, code, en_US/my_MM name, account type, reconcile, account tags, non-trade |
| `data/template/account.tax.group-mm.csv` | 10 groups | `MM_TAX_GROUPS`: xmlid, en_US/my_MM name, country code |
| `data/template/account.tax-mm.csv` | 18 taxes, 72 repartition lines | `MM_TAXES`: tax fields plus four repartition lines each (base/tax x invoice/refund) with account and tax-closing values |

Status: the data is **Ported** as data, with its counts pinned by
`tests/bundle.test.ts` and every parent, tax-group and repartition account
reference checked to resolve. The **ORM loading** of these files
(`_load_data`/`try_loading`), the Myanmar runtime translation, the
`l10n_account_withholding_tax` dependency that defines `is_withholding_tax`,
and the views are **Out of scope**. No loader exists in this package, so no
database rows are claimed.

`demo/demo_company.xml` is **Out of scope**: it creates a partner, a company
and calls ORM functions. `views/res_bank_views.xml` and
`views/res_config_settings_views.xml` are **Out of scope** (UI).
`i18n/my.po` is **Out of scope** as runtime translation; the Myanmar names are
carried as data where the CSV provides them.

Evidence: `odoo-old/addons/l10n_mm/` at commit 67611077d3ee (models, data,
tests), `odoo-old/addons/account_qr_code_emv/models/res_bank.py`,
`packages/addon-account-qr-code-emv/` and the tests under
`packages/addon-l10n-mm/tests/`.
