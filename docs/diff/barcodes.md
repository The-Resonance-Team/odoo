# Barcode nomenclatures

## Scope

Odoo 20 `barcodes` defines `barcode.nomenclature` and `barcode.rule`,
extends `res.company` with a default nomenclature, and adds a barcode key
timeout to the `ir.http` session info. This slice adds the pure behavior in
`packages/addon-barcodes`: one root entry point,
`packages/addon-barcodes/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-barcodes` sits in tier 1 next to `addon-base`; Odoo's `barcodes`
manifest depends on `web` (which pulls in `base`), and the package imports no
addon at all.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/barcodes/`). Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-barcodes` and unit-tested; it
does not mean the ORM wiring, SQL, indexes, access rules, views, assets,
controllers or DML around it are ported.

## Method mapping

### `barcode.nomenclature` (`models/barcode_nomenclature.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `UPC_EAN_CONVERSIONS` | `8-13` | `UPC_EAN_CONVERSIONS` | **Ported**: the four values and their untranslated labels. |
| `upc_ean_conv` field default | `22-24` | `DEFAULT_UPC_EAN_CONVERSION` | **Ported** default (`always`); the field schema is out of scope. |
| `sanitize_ean` | `26-33` | `sanitizeEan` | **Ported**, verified for zero padding and for an already valid EAN-13. |
| `sanitize_upc` | `35-41` | `sanitizeUpc` | **Ported**, verified with a valid UPC-A. |
| `match_pattern` | `43-84` | `matchPattern` | **Ported**, verified through the EAN-8/EAN-13 value cases and directly for a matching and a non-matching pattern. The barcode is escaped, the `{N...D...}` content becomes the value, and the base code and pattern get zeros. |
| `parse_barcode` | `86-89` | `parseBarcode` | **Ported**: `urn:` goes to `parseUri`, everything else to the rules. |
| `parse_nomenclature_barcode` | `91-142` | `parseNomenclatureBarcode` | **Ported** for the decision: per-rule encoding gate, UPC/EAN conversion branches, alias rewrite and continue, first product rule wins. `rule_ids` ordering is the caller's (see `_order` below). |
| `parse_uri` | `144-167` | `parseUri` | **Ported** for lgtin, sgtin, sgtin-96, sgtin-198, sscc and sscc-96; an unknown identifier returns the URI unchanged. |
| `_convert_uri_gtin_data_into_tracking_number` | `169-191` | `convertUriGtinDataIntoTrackingNumber` | **Ported**, verified by the lgtin, sgtin and sgtin-96 Odoo cases. |
| `_convert_uri_sscc_data_into_package` | `193-206` | `convertUriSsccDataIntoPackage` | **Ported**, verified by the sscc Odoo case. |
| `_unlink_except_default` | `208-215` | `checkNomenclatureNotDefault` | **Ported** for the decision (a default record cannot be deleted); the `ondelete` hook, the recordset membership and the unlink are the caller's. |

### `barcode.rule` (`models/barcode_rule.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_order = 'sequence asc, id'` | `10` | `NomenclatureLike.rules` | **Caller contract**: the parse consumes rules already ordered. The ORM ordering is out of scope. |
| field defaults | `15-28` | `BARCODE_RULE_DEFAULTS` | **Ported** defaults (`encoding any`, `type product`, `pattern .*`, `alias 0`); the field schema is out of scope. |
| `_check_pattern` | `30-48` | `checkPattern` | **Ported**, verified for valid patterns and for each Odoo test error: empty braces, decimal before integer, multiple brace groups, a lone `*` and an invalid regular expression. |

### `res.company` (`models/res_company.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_default_nomenclature` | `9-10` | `DEFAULT_NOMENCLATURE_XML_ID` | **Out of scope**: the XML id constant is exported; the `env.ref` lookup and the ORM field default are not ported. |
| `nomenclature_id` field | `12-16` | none | **Out of scope**: schema and ORM default. |

### `ir.http` (`models/ir_http.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `session_info` | `10-14` | `barcodeSessionInfo` | **Ported** for the pure decision: only an internal user gets `max_time_between_keys_in_ms`, and a missing or zero config value falls back to 150. `_is_internal`, the config lookup and the `super()` payload are the caller's. |

### Supporting `odoo/tools/barcode.py`

| Odoo 20 function | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `get_barcode_check_digit` | `50-72` | `getBarcodeCheckDigit` | **Ported**, verified for EAN-8, EAN-13 and an all-zero barcode. |
| `check_barcode_encoding` | `75-93` | `checkBarcodeEncoding` | **Ported**, verified for `any`, EAN-8, EAN-13, the EAN-13 leading-zero rule and UPC-A. |

## Verified versus unknown

**Verified** by `packages/addon-barcodes/tests/` (48 tests across five files):
the GS1 check digit and encoding checks, the Odoo EAN-8 cases (simple rule,
value rule, multiple rules), the EAN-13 value and sequence cases, the URI
conversions, alias continuation, pattern validation and the session/default
decisions. Expected values are transcribed from the Odoo source and the named
Odoo tests; no differential run against a live Odoo is included.

**Unknown**: ORM compute/store/depends wiring, `rule_ids` ordering and cache
invalidation, record rules and access rights, the data file's default
nomenclature and rule, `ondelete` behavior, translations of the error
messages, `_is_internal` semantics, storage of the
`barcode.max_time_between_keys_in_ms` parameter, views/assets/controllers, and
the barcode scanning frontend. The UPC/EAN conversion branches are ported as
written but are unreachable for matching: the gate checks the original
barcode against the rule encoding, so a 12-digit UPC-A never passes an EAN-13
gate and a 13-digit EAN-13 never passes a UPC-A gate (source-verified at
`:116-121`; no Odoo test covers it). Python `re` and JavaScript `RegExp`
differ for exotic pattern syntax (inline flags, possessive quantifiers,
`\A`-`\Z`); the Odoo patterns in this module are a small subset and the
difference is unknown for patterns outside it.

## Intentional differences

- Odoo's parsed dict key `base_code` is `baseCode` here; `False` is `null`.
- `UserError`/`ValidationError` become `BarcodeError` with a stable code and
  the English source message; callers translate.
- An empty barcode with an EAN-13 rule raises `IndexError` in Odoo (it indexes
  `barcode[0]` before the length check); the port treats it as no match.
- A non-numeric barcode passed to the check-digit helper raises `ValueError`
  in Odoo; the port raises `BarcodeError` with code `invalid-digit`.
- Python's digit checks accept Unicode digits (`whole_part.isdigit()` in
  `match_pattern`, `re.match(r"^\d+$", ...)` in `check_barcode_encoding` and
  `int(digit)` in `get_barcode_check_digit`); the port accepts ASCII digits
  only (`matchPattern`, `checkBarcodeEncoding`, `getBarcodeCheckDigit`).
- `parse_uri` unpacks the last two colon parts; a URI with fewer parts raises
  `ValueError` in Odoo and is treated as an unknown identifier here.

## Evidence

`odoo-old/addons/barcodes/models/barcode_nomenclature.py`,
`barcode_rule.py`, `res_company.py`, `ir_http.py`,
`odoo-old/odoo/tools/barcode.py`,
`odoo-old/addons/barcodes/tests/test_barcode_nomenclature.py`, and the tests
under `packages/addon-barcodes/tests/`.
