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

## Form 01/GTGT tax report structure

`packages/addon-l10n-vn` carries the structure of Odoo 20's
`l10n_vn/data/account_tax_report_data.xml` as generated data:
`lib/report-bundle.json`, typed by `VN_TAX_REPORT` in `lib/report.ts`.
`loadVnTaxReport` in `lib/report-loader.ts` writes the four row kinds
(`AccountReport`, `AccountReportColumn`, `AccountReportLine`,
`AccountReportExpression`) with `l10n_vn.<xmlid>` identifiers.

### What is represented

| XML records | Count | Rewrite representation |
| --- | --- | --- |
| `account.report` | 1 | `VN_TAX_REPORT` header (name en/vi, country ref, root report ref, filters, load-more limit) |
| `account.report.column` | 4 | `columns` (name en/vi, expression label, figure type, sequence) |
| `account.report.line` | 27 | `lines` (code, name en/vi, hierarchy level, parent, sequence, foldability) |
| `account.report.expression` | 82 | `expressions` per line (label, engine, verbatim formula, subformula, date scope, carryover target, references) |

The XML sets no sequence: the recorded values are Odoo's XML-loader
`auto_sequence` counter (report 10, columns 20-50, lines 60-320). Foldability
is Odoo's `_compute_foldability` result for this data. Each expression
records its verbatim formula plus what that formula reads: 29 tax tag names
for the `tax_tags` expressions (27 loaded by the tax bundle plus report-only
`MHND_VAT_0` and `MHNK_VAT_0`), 20 report line codes for the
`aggregation` expressions, and no account code prefixes (no
`account_codes` expression).

### Status

| Area | Status |
| --- | --- |
| XML structure and formulas | **Ported**, counts pinned by `tests/report.test.ts` |
| Database rows | **Ported**, `loadVnTaxReport`; idempotent replay and reload refusal covered by `tests/report-loader.integration.ts` |
| Report engine (formula evaluation, rendering) | **Unknown / not built**: no engine consumes the rows, so evaluation behavior is unknown |
| PDF/XLSX export and UI | **Not built** |
| Odoo fields not set by the XML (active, availability, figure types, ...) | **Unknown**: left at the database default, no parity claimed |

`root_report_id ref account.generic_tax_report` resolves by the Odoo xmlid
`account.generic_tax_report`; when that report is absent the field is dropped
with a `report_root_unresolved` warning. `country_id ref base.vn` resolves to
`Country.code = 'VN'`. The loader does not create the two report-only tax tags.

Evidence: `odoo-old/addons/l10n_vn/data/account_tax_report_data.xml` at commit
67611077d3ee, `odoo-old/addons/account/models/account_report.py`,
`packages/addon-l10n-vn/lib/report.ts`, `lib/report-loader.ts`,
`tests/report.test.ts` and `tests/report-loader.integration.ts`.
