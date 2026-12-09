# Vietnam localization behavior

## EMV VietQR payload

`packages/addon-l10n-vn` ports the pure part of Odoo 20's VietQR generation
from `l10n_vn` and its `account_qr_code_emv` dependency. The public entry
point is `packages/addon-l10n-vn/index.ts`; `lib/emv.ts` (TLV serialization,
CRC-16, currency codes) and `lib/vietqr.ts` (VN overrides) stay private.
The builder takes plain partner-bank values, amount, currency (name and
rounding) and communication strings and returns the EMVCo TLV payload with
the CRC-16/CCITT-FALSE suffix. Recordsets, ORM fields, the invoice view and QR
image rendering are not ported, so no database or endpoint behavior is claimed.

### Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's output; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_check_vn_proxy` | `l10n_vn/models/res_bank.py:18-23` | `checkVnProxy` | **Ported, verified** for the four VN proxy types, `none`, unset, an unsupported type and a non-VN account. Returns Odoo's `ValidationError` message instead of raising; the ORM constraint trigger is not ported (the storage gap is recorded in [Port stack S11–S24](schema-port-stack-s11-s24.md)). |
| `_get_emv_qr_code_names` | `l10n_vn/models/res_bank.py:24-27` | `emvQrCodeName` | **Ported, verified** for VN (`VietQR Code`) and non-VN (undefined). The `_()` translation is not ported: the English source string is returned. |
| `_compute_country_proxy_keys` | `l10n_vn/models/res_bank.py:28-33` | `countryProxyKeys` | **Ported, verified** for VN and non-VN. |
| `_compute_display_qr_setting` | `l10n_vn/models/res_bank.py:34-38` | `displayQrSetting` | **Ported, verified** for VN and non-VN. The `company` context dependency is not modelled. |
| `_get_merchant_account_info` | `l10n_vn/models/res_bank.py:40-61` | internal `merchantAccountInfo`, through `buildVnEmvQrPayload` | **Ported, verified** for all four proxy mappings (`QRPUSH`, `QRPUSH`, `QRIBFTTC`, `QRIBFTTA`) and the `bank_acc` Odoo payload vector. |
| `_get_additional_data_field` | `l10n_vn/models/res_bank.py:63-67` | internal `additionalDataField`, through `buildVnEmvQrPayload` | **Ported, verified** for Odoo's `INV/TEST/0001` → `0811INVTEST0001` vector, the second VN sanitization (`@#&+/` removed) and `include_reference` off. |
| `_get_qr_code_vals_list` | `l10n_vn/models/res_bank.py:69-74` and `account_qr_code_emv/models/res_bank.py:87-110` | internal `qrCodeValsList`, through `buildVnEmvQrPayload` | **Ported, verified** for the two Odoo payload vectors, a zero amount at the currency rounding, the state-name city fallback and structured-over-free communication. |
| `_get_error_messages_for_qr` | `l10n_vn/models/res_bank.py:76-85` | `vnQrErrorMessage` | **Ported, verified** for a non-VND currency and a missing BIC. Non-VN accounts return null here (another localization or the base module owns them), so the base `account_qr_code_emv` "No EMV QR Code is available" message is not claimed. |
| `_check_for_qr_code_errors` | `l10n_vn/models/res_bank.py:87-100` | `checkVnQrCode` | **Ported, verified** for missing city/state, state fallback, missing proxy type, unsupported proxy type and missing proxy value. `Missing Merchant Account Information.` is unreachable in Odoo 20 (a `(None, None)` tuple is truthy) and is not covered. |
| `_serialize` | `account_qr_code_emv/models/res_bank.py:31-36` | internal `serialize` | **Ported**, verified through both exact payload vectors. Code-point length matches Python `len` for the ASCII payloads; non-BMP values are not vector-tested. |
| `_remove_accents` | `account_qr_code_emv/models/res_bank.py:38-39` | `removeVietnameseAccents` | **Ported, verified** against Odoo's full `test_remove_vietnamese_accents` string. Combining marks are stripped with Unicode `\p{M}` instead of `unicodedata.combining`; general Unicode equivalence is unknown. |
| `_get_crc16` | `account_qr_code_emv/models/res_bank.py:67-75` | internal `crc16` | **Ported, verified** by the CRC of both Odoo payload vectors. |
| `_get_merchant_category_code` | `account_qr_code_emv/models/res_bank.py:84-85` | inline `0000` in `qrCodeValsList` | **Ported**, verified through both payload vectors. |
| `_get_qr_vals` (EMV branch) | `account_qr_code_emv/models/res_bank.py:113-123` | `buildVnEmvQrPayload` | **Ported, verified** for `emv_qr`. The non-EMV dispatch to `super()` is not modelled; VN exposes only EMV. |
| `CURRENCY_MAPPING` | `account_qr_code_emv/const.py` | private table in `lib/emv.ts` | **Ported**; only `VND` (`704`) is verified by the vectors. The other ISO numeric codes are copied data, not exercised. |

### Verified versus unknown

Verified by `packages/addon-l10n-vn/tests/vietqr.test.ts`: both whole payload
strings from `test_l10n_vn_emv_qr.py`, including their CRC; the accent-folding
vector; the proxy-type selection constraint; each reachable user-error message;
the state-name merchant-city fallback; zero-amount omission; communication
precedence; and the merchant service code per proxy type.

Unknown or not implemented:

- ORM fields, compute/store wiring, recordset iteration, access rules, company
  context and translations.
- The invoice-level `_generate_qr_code`, `display_qr_code`, silent-error
  handling, the QR image/report URL and rendering.
- Non-VND currency codes, float stringification edge cases (for example
  scientific notation for very large amounts) and full Unicode accent
  equivalence.
- Multi-record constraint behavior: the pure functions decide one account at a
  time and the caller loops and raises.

Evidence: `odoo-old/addons/l10n_vn/models/res_bank.py`,
`odoo-old/addons/l10n_vn/tests/test_l10n_vn_emv_qr.py`,
`odoo-old/addons/account_qr_code_emv/models/res_bank.py`,
`odoo-old/addons/account_qr_code_emv/const.py`, and the tests under
`packages/addon-l10n-vn/tests/`.