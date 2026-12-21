# Hong Kong localization behavior

`packages/addon-l10n-hk` ports the pure part of Odoo 20's `l10n_hk` addon.
The public entry point is `packages/addon-l10n-hk/index.ts`; `lib/fps.ts`
(FPS QR decisions), `lib/template-defaults.ts` (chart template defaults) and
`lib/bundle.ts` (the typed surface of `lib/bundle.json`) stay private.
Recordsets, ORM fields, database loading, views, demo data and translations are
not ported, so no database or endpoint behavior is claimed. The chart data is
carried as generated data in `lib/bundle.json`; `generate/bundle.ts` documents
its provenance.

Reference pin: `odoo-old/addons/l10n_hk` at Odoo 20 commit `67611077d3ee`.

## FPS QR code and proxy validation

`l10n_hk/models/res_bank.py` extends `res.partner.bank` with three FPS
identifier types and the Hong Kong FPS payload. The port builds on
`@odoo/addon-account-qr-code-emv`, whose pure base functions
(`getQrVals`, `checkForQrCodeErrors`, `getErrorMessagesForQr`, TLV
serialization and CRC-16) are the `account_qr_code_emv` port documented in
[Account QR code EMV](account-qr-code-emv.md).

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_check_hk_proxy` | `l10n_hk/models/res_bank.py:16-27` | `checkHkProxy` | **Ported, verified** for the three FPS types, `none`, unset, an unsupported type, the 7/9 FPS ID lengths, the mobile `+country-digits-digits` pattern (Unicode decimal digits included, as Python `\d`), the `single_email_re` pattern and a non-HK account. Returns Odoo's `ValidationError` message instead of raising; the ORM constraint trigger is not ported. |
| `_get_emv_qr_code_names` | `l10n_hk/models/res_bank.py:29-31` | `emvQrCodeName` | **Ported, verified** for HK (`FPS QR Code`) and non-HK (undefined). The `_()` translation is not ported: the English source string is returned. |
| `_compute_country_proxy_keys` | `l10n_hk/models/res_bank.py:33-37` | `countryProxyKeys` | **Ported, verified** for HK (`id,mobile,email`) and non-HK (empty). |
| `_compute_display_qr_setting` | `l10n_hk/models/res_bank.py:39-43` | `displayQrSetting` | **Ported, verified** for HK and non-HK. The `company` context dependency is not modelled. |
| `_get_merchant_account_info` | `l10n_hk/models/res_bank.py:47-61` | `hkMerchantAccountInfo`, through `buildHkEmvQrPayload` | **Ported, verified** for the three proxy mappings (FPS tags 2, 3, 4) and the FPS GUID. Odoo indexes its mapping with `proxy_type`, so an unsupported type is a Python `KeyError`; the port raises a typed `HkPortError` (`unsupported_fps_proxy_type`), covered by a test. Non-HK accounts return the base hook's `(None, None)`, modelled as null. |
| `_get_additional_data_field` | `l10n_hk/models/res_bank.py:63-66` | `hkAdditionalDataField`, through `buildHkEmvQrPayload` | **Ported, verified** for the HK reference in tag 5 and for a non-HK account (null). The comment arrives already accent-folded and filtered by the base implementation. |
| `_get_error_messages_for_qr` | `l10n_hk/models/res_bank.py:68-74` | `hkQrErrorMessage` | **Ported, verified** for a non-HKD/CNY currency, HKD, CNY and the non-HK fallback to the base EMV message. |
| `_check_for_qr_code_errors` | `l10n_hk/models/res_bank.py:76-80` | `checkHkQrCode` | **Ported, verified** for the FPS-type message (unset and `none`), the base messages (missing city, missing identifier value) and a complete account. Odoo's HK override runs before the base checks, so a HK account with no proxy type reports the FPS message, not `Missing Account Identifier Type.` |
| `_get_qr_vals` (EMV branch) | inherited from `account_qr_code_emv/models/res_bank.py:113-121` | `buildHkEmvQrPayload` | **Ported, verified** by both whole payload strings from the Odoo test. The non-EMV dispatch to `super()` is not modelled. |

### Verified versus unknown

Verified by `packages/addon-l10n-hk/tests/fps.test.ts`: both whole payload
strings from `test_l10n_hk_emv_qr.py` including their CRC; the FPS identifier
tag per proxy type; include-reference off; each reachable user-error message;
the check order; the proxy constraint messages; and the country compute hooks.

Unknown or not implemented:

- ORM fields, compute/store wiring, recordset iteration, access rules, company
  context and translations.
- The invoice-level `_generate_qr_code`, default method selection, silent-error
  handling, the QR image/report URL and rendering.
- Multi-record constraint behavior: the pure functions decide one account at a
  time and the caller loops and raises.
- Float stringification edge cases (for example scientific notation for very
  large amounts) and currencies outside the HK vectors.

## Chart template defaults and chart data

`l10n_hk/models/template_hk.py` supplies the chart template values, and the
CSV/XML files supply the chart itself.

| Odoo 20 method or data | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_hk_template_data` | `template_hk.py:9-13` | `hkChartTemplateDefaults().codeDigits` | **Ported**: `codeDigits` is `'6'`. Applying it to account code padding is loader work and not ported. |
| `_get_hk_res_company` | `template_hk.py:15-41` | `hkChartTemplateDefaults().company` | **Ported** as the 21 field defaults (one literal boolean, three code prefixes, one country reference and sixteen account references), verified exactly. The company-id keying and the database write are not ported. |
| `_get_account_parent_xmlid` | `template_hk.py:43-50` | `hkAccountParentXmlid`, `HK_ACCOUNT_PARENT_XMLIDS` | **Ported, verified** for the three HK prefixes and the fallback for other prefixes and templates. |
| `_get_hk_account_journal` | `template_hk.py:52-58` | `hkChartTemplateDefaults().journals` | **Ported**: the bank journal default account. |
| `_get_hk_account_account` | `template_hk.py:60-79` | `hkChartTemplateDefaults().accounts` | **Ported** as the 14 per-account field maps, verified exactly. |
| `account.account-hk.csv` | `data/template/account.account-hk.csv` | `HK_ACCOUNTS` | **Ported as data**: 217 account rows. The ORM import is out of scope. |
| `account.account.tag.csv` | `data/account.account.tag.csv` | `HK_TAGS` | **Ported as data**: 3 account tags on `base.hk`. |
| `account.depreciation.model-hk.csv` | `data/template/account.depreciation.model-hk.csv` | `HK_DEPRECIATION_MODELS` | **Ported as data**: 7 asset depreciation models. |
| `account_chart_template_data.xml` | `data/account_chart_template_data.xml` | — | **Out of scope**: it only activates `base.CNY`; currency data belongs to base/currency packages. |
| `views/res_bank_views.xml`, `views/res_config_settings_views.xml` | `views/` | — | **Out of scope**: UI views. |
| `demo/demo_company.xml` | `demo/` | — | **Out of scope**: demo data and `try_loading`. |
| `i18n/l10n_hk.pot`, `i18n/zh_TW.po` | `i18n/` | — | **Out of scope**: translations. The bundle keeps the `zh_HK` column values of the CSVs; `zh_TW` is not applied. |

### Dataset counts

`HK_COUNTS`: 217 accounts (58 parent accounts, 177 active, 14 with a
depreciation model), 3 tags and 7 depreciation models. All parent, tag and
depreciation-model references resolve; the generator asserts that, and
`tests/bundle.test.ts` re-checks it from the public bundle.

### Verified versus unknown

Verified by `packages/addon-l10n-hk/tests/bundle.test.ts` and
`tests/template-defaults.test.ts`: the counts, provenance, reference closure,
unique six-digit codes, representative transcribed rows, the exact template
defaults and the fail-closed target check.

Unknown or not implemented:

- Applying the bundle to the database (accounts, tags, depreciation models,
  company and journal defaults), `code_digits` padding and parent-prefix
  resolution during a chart load.
- The translated values outside the CSV's en_US and zh_HK columns.
- Whether Odoo's generic chart loader derives more defaults from these files
  than the explicit template methods listed above.

## Taxes, fiscal positions and tax reports

`l10n_hk` at the pin ships no tax, tax group, fiscal position or tax report
data (its manifest loads none), and Hong Kong has no tax-id validator in the
base addon. Those generic localization areas are therefore empty for HK, not
silently omitted: there is nothing to map. The chart tags that happen to be
account tags are carried in `HK_TAGS`.

Evidence: `odoo-old/addons/l10n_hk` (all files at commit 67611077d3ee),
`odoo-old/addons/account_qr_code_emv/models/res_bank.py`,
`odoo-old/addons/account/models/res_partner_bank.py` and the tests under
`packages/addon-l10n-hk/tests/`.
