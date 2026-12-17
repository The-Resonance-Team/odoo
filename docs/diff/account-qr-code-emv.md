# Account QR code EMV

## Scope

Odoo 20 `account_qr_code_emv` is the bridge that teaches `res.partner.bank`
to build EMVCo merchant-presented QR payloads. The whole Python side is
`models/res_bank.py` (162 lines, inherited by the country localizations) plus
the ISO 4217 table in `const.py` (53 lines). The rest of the addon is
presentation: `views/res_bank_views.xml` and translations.

The rewrite lives in `packages/addon-account-qr-code-emv`: one root entry
point, `index.ts`, with `lib/emv.ts` (TLV primitives, currency codes, CRC) and
`lib/res-bank.ts` (the model decisions) private. Tests import only the root
file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/account_qr_code_emv/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-account-qr-code-emv` and
unit-tested; it does not mean the ORM wiring, the barcode rendering or the
translation around it is ported.

## Method mapping

### `res.partner.bank` (`models/res_bank.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `display_qr_setting`, `company_qr_code`, `include_reference`, `proxy_type`, `country_proxy_keys`, `proxy_value` | `13-28` | none | **Out of scope**: field storage and the compute/inverse wiring. The values are inputs of the ported functions. |
| `_serialize` | `30-35` | `serialize` in `lib/emv.ts` | **Ported**: two-digit tag and code-point length, then the value; null and '' are omitted, 0 is kept. No Odoo test; evidence `tests/emv.test.ts`. A null tag with a value raises TypeError like Python's f-format. |
| `_remove_accents` | `37-39` | `removeAccents` in `lib/res-bank.ts` | **Ported**: NFKD, drop combining marks, then đ/Đ to d/D. Evidence: the `l10n_vn` test (`addons/l10n_vn/tests/test_l10n_vn_emv_qr.py:104-107`) and `tests/res-bank.test.ts`. |
| `_get_emv_qr_code_names` | `41-44` | `getAvailableQrMethods` parameter | **Out of scope**: the base hook returns `{}`; the country name is an input of the available-methods decision. |
| `_compute_company_qr_code` | `46-55` | none | **Out of scope**: `res.company` `_read_group` and ORM compute. |
| `_compute_country_proxy_keys` | `57-59` | none | **Out of scope**: ORM compute that sets a constant the localizations override. |
| `_compute_display_qr_setting` | `61-64` | none | **Out of scope**: ORM compute that sets a constant the localizations override. |
| `_get_crc16` | `66-76` | `crc16` in `lib/emv.ts` | **Ported**: CRC-16/CCITT-FALSE over UTF-8 bytes. Evidence: the standard check value 0x29B1 for '123456789' and both `l10n_vn` payload CRCs (`test_l10n_vn_emv_qr.py:89-123`). |
| `_get_merchant_account_info` | `78-79` | `merchantAccountInfo` input | **Ported** as a hook: the default is `(None, None)`, localizations return a tag and value. |
| `_get_additional_data_field` | `81-82` | `getAdditionalDataField` input | **Ported** as a hook: the base returns None; the hook receives the sanitized comment. |
| `_get_merchant_category_code` | `84-85` | `merchantCategoryCode` input | **Ported** as a hook: the base returns '0000'. |
| `_get_qr_code_vals_list` | `87-111` | `getQrCodeValsList` | **Ported**: the ordered EMVCo fields, the amount omission/int conversion, merchant name/city truncation and comment sanitizing. Evidence `tests/res-bank.test.ts`. |
| `_get_qr_vals` | `113-122` | `getQrVals` | **Ported** for 'emv_qr': serialize, append `6304`, append the uppercase CRC. Another method returns null, Odoo's super() delegation. |
| `_get_qr_code_generation_params` | `124-134` | `getQrCodeGenerationParams` | **Ported** for the barcode values (QR, quiet 0, 128x128, human-readable); the actual rendering is out of scope. |
| `_check_for_qr_code_errors` | `136-146` | `checkForQrCodeErrors` | **Ported**: missing merchant account information (only when the hook returns None, since `(None, None)` is truthy), city, proxy type and value, in Odoo order. |
| `_get_available_qr_methods` | `148-153` | `getAvailableQrMethods` | **Ported**: the method tuple appended with priority 30 and the country name. The label translation is not ported. |
| `_get_error_messages_for_qr` | `155-162` | `getErrorMessagesForQr` | **Ported**: the no-account and no-country messages. |
| `const.py` currency table | `const.py:3-53` | `CURRENCY_MAPPING`, `currencyCode` | **Ported**: every entry, and the Python KeyError becomes a thrown Error. |

## Out of scope

- `views/res_bank_views.xml` and translations (`i18n/`).
- Barcode/QR image rendering and the report that embeds it.
- ORM computes, inverses, constraints and `_read_group` (fields, company QR
  flag, display setting, proxy keys).
- The base `res.partner.bank` implementation in `addon-account` that this
  addon inherits (`_get_qr_vals` super, `_get_qr_code_generation_params` super,
  `_check_for_qr_code_errors` super, `_get_available_qr_methods` super).
- Country-localization overrides (e.g. `l10n_vn`, `l10n_th`), each a separate
  addon.

## Unknown

- No differential run against Odoo. `account_qr_code_emv` ships no `tests/`
  directory, so expected values come from the source, the `l10n_vn` vectors
  and the standard CRC check value.
- `remove_accents` uses Python `unicodedata.combining`; the port drops all
  `\p{M}` marks. They agree for the Latin ranges exercised; other scripts are
  not verified.
- A fractional amount: Odoo may carry a Decimal and keep trailing zeros
  (`Decimal('100.50')` serializes as `100.50`); the port takes a JS number, so
  100.5 serializes as `100.5`. Not verified against Odoo for Decimal inputs.
- Whether the amount is passed as float or Decimal by `account` in every call
  path: not established here.

## Intentional differences

- Recordsets and ORM fields are plain input objects; booleans from Odoo
  (`False`) are `null`; record ids are numbers.
- Messages are returned in English, the source of Odoo's translated strings;
  translation happens in the caller.
- The CRC is implemented with a 16-bit mask after every shift. This is exact:
  the low 16 bits of Odoo's unmasked shift register follow the same recurrence
  because only bit 15 feeds the polynomial back.
- `serialize` throws a TypeError for a null tag with a non-empty value,
  matching Python's f-string failure.
