# Account QR code SEPA

## Scope

Odoo 20 `account_qr_code_sepa` adds SEPA Credit Transfer QR generation to
`res.partner.bank`. The Python side is `models/res_bank.py` (81 lines); the
rest of the addon is translations and one test file
(`tests/test_sepa_qr.py`). The QR values call
`is_valid_structured_reference` and `sanitize_structured_reference` from
`addons/account/tools/structured_reference.py` (207 lines).

The rewrite lives in `packages/addon-account-qr-code-sepa`: one root entry
point, `index.ts`, with `lib/res-bank.ts` (the model decisions) and
`lib/structured-reference.ts` (the account helpers the model calls) private.
Tests import only the root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/account_qr_code_sepa/` unless stated otherwise).
Line numbers are that checkout's.

"Ported" means the pure body is in `addon-account-qr-code-sepa` and
unit-tested; it does not mean the ORM wiring, the barcode rendering or the
translation around it is ported.

## Method mapping

### `res.partner.bank` (`models/res_bank.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_qr_vals` | `11-36` | `getSepaQrVals` | **Ported** for 'sct_qr': the 12 BCD lines, structured reference validity/sanitizing versus free comment, amount rounding and formatting, 71/141 code-point cuts. Evidence: `test_get_qr_vals_communication` (`tests/test_sepa_qr.py:83-138`) and `tests/sepa-qr.test.ts`. Another method returns null (Odoo's super() delegation). |
| `_get_qr_code_generation_params` | `38-48` | `getSepaQrCodeGenerationParams` | **Ported** for the barcode values with the lines joined by a newline; rendering is out of scope. |
| `_get_error_messages_for_qr` | `50-67` | `getSepaErrorMessages` | **Ported**: the EUR, IBAN account type and SEPA IBAN prefix messages, joined with CRLF, in Odoo order. The `base.sepa_zone` country codes are caller input. Evidence: the non-SEPA IBAN and USD cases of `test_sepa_qr_code_generation` (`tests/test_sepa_qr.py:43-61`). |
| `_check_for_qr_code_errors` | `69-74` | `checkSepaQrCodeErrors` | **Ported**: the holder/partner name message for 'sct_qr'. |
| `_get_available_qr_methods` | `76-80` | `getAvailableSepaQrMethods` | **Ported**: the method appended with priority 20; the label translation is not ported. |

### Supporting helpers (`addons/account/tools/structured_reference.py`)

`addon-account` does not expose these yet, so this package carries the pure
port; it can move to `@odoo/addon-account` later without changing behavior.

| Odoo 20 function | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `sanitize_structured_reference` | `8-18` | `sanitizeStructuredReference` | **Ported**: whitespace removal and the Belgian +++/*** unwrapping. Evidence `tests/structured-reference.test.ts`. |
| `is_valid_structured_reference_iso` | `32-38` | `isValidStructuredReferenceIso` | **Ported**: ISO 11649 shape and the mod 97-10 check. |
| `is_valid_structured_reference_be` | `40-47` | `isValidStructuredReferenceBe` | **Ported**: mod 97 of the first 10 digits against the last 2. |
| `is_valid_structured_reference_dk` | `50-62` | `isValidStructuredReferenceDk` | **Ported**: 71</75< format and Luhn on the payment reference. |
| `is_valid_structured_reference_fi` | `64-75` | `isValidStructuredReferenceFi` | **Ported**: 7-3-1 weighted sum and check digit. |
| `is_valid_structured_reference_no_se` | `77-84` | `isValidStructuredReferenceNoSe` | **Ported**: digits only, Luhn. |
| `is_valid_structured_reference_nl` | `87-124` | `isValidStructuredReferenceNl` | **Ported**: the Dutch betalingskenmerk (7 digits, 9-16 with a check digit, never 15). |
| `is_valid_structured_reference_si` | `126-168` | `isValidStructuredReferenceSi` | **Ported**: SI01 model and mod 11 check digit. |
| `is_valid_structured_reference` | `170-186` | `isValidStructuredReference` | **Ported**: the country chain in Odoo order, ISO last; empty is invalid. |
| `format_structured_reference_iso` | `20-30` | none | **Out of scope**: not used by `account_qr_code_sepa`. |
| `is_valid_structured_reference_for_country` | `189-207` | none | **Out of scope**: not used by `account_qr_code_sepa`. |

### Framework helper

| Odoo 20 function | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `float_repr` | `odoo/tools/float_utils.py:313-330` | `floatRepr` | **Ported**: zero at the precision becomes 0.0, then fixed fractional digits. Rounding itself comes from `@odoo/pkg-currency` (`roundCurrency`). |

## Out of scope

- `i18n/` translations.
- Barcode/QR image rendering and the report that embeds it.
- `base.sepa_zone` and its country data; the caller supplies the codes.
- `res.currency.round` and `decimal_places` storage; the caller supplies the
  currency facts (rounding via `pkg-currency`).
- The base `res.partner.bank` implementation in `addon-account`
  (`sanitized_account_number`, `account_type`, `holder_name`, the super()
  branches of `_get_qr_vals`, `_get_qr_code_generation_params`,
  `_get_error_messages_for_qr`, `_check_for_qr_code_errors` and
  `_get_available_qr_methods`).

## Unknown

- No differential run against Odoo. Expected values come from the source and
  the cited test cases.
- `float_repr` is C `%.*f`; JS uses `toFixed`. Both print the exact binary
  value with fixed digits, but exact ties round differently in principle (C
  honours the process rounding mode, JS rounds ties away from zero). No case
  with such a tie was verified.
- The Luhn and ISO 11649 checks are reimplemented from the python-stdnum
  documented algorithms; the library itself was not run in this environment.
- The SEPA zone country list is data, not behavior: no list is shipped, so the
  non-IBAN exclusion is verified only with representative codes.

## Intentional differences

- Recordsets and ORM fields are plain input objects; Odoo `False` is `null`;
  record ids are numbers.
- Messages are returned in English, the source of Odoo's translated strings.
- The structured-reference helpers live in this package until
  `@odoo/addon-account` exposes them.
- Python slicing counts code points; the port does too.
