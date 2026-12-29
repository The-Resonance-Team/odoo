# Barcode GS1 nomenclature

## Scope

Odoo 20 `barcodes_gs1_nomenclature` extends `barcodes` with GS1-128
nomenclature support: GS1 date conversion, extended barcode decomposition,
FNC1 separator handling, EPC (SGTIN/SSCC/SGLN) decoding and the GS1 rule
fields. This slice adds the pure behavior in
`packages/addon-barcodes-gs1-nomenclature`: one root entry point,
`packages/addon-barcodes-gs1-nomenclature/index.ts`, with `lib/` private.
Tests import only that root file. The addon depends on `addon-barcodes`
(`getBarcodeCheckDigit`) and sits in tier 1 of `.dependency-cruiser.cjs`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/barcodes_gs1_nomenclature/`). Line numbers are
that checkout's.

"Ported" means the pure decision is in
`addon-barcodes-gs1-nomenclature` and, where marked verified, unit-tested;
it does not mean the ORM wiring, SQL, indexes, access rules, views, assets,
controllers or DML around it are ported.

## Method mapping

### `barcode.nomenclature` (`models/barcode_nomenclature.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `is_gs1_nomenclature` field | `8-11` | `Gs1NomenclatureLike.isGs1Nomenclature` | **Ported**: plain boolean on the nomenclature input. |
| `gs1_separator_fnc1` field default | `12-14` | `DEFAULT_GS1_SEPARATOR_FNC1` | **Ported** default (`(Alt029|#|\x1D)`); the field schema is out of scope. |
| `_check_pattern` (FNC1 separator) | `16-23` | `checkGs1Separator` | **Ported** for the regex validity check on `gs1_separator_fnc1`. |
| `gs1_date_to_date` | `25-52` | `gs1DateToDate` | **Ported, verified** for the Odoo date cases (century rule, month-end and leap-day handling; invalid date throws). |
| `parse_gs1_rule_pattern` | `54-86` | `parseGs1RulePattern` | **Ported**: measure (decimal position from the AI), identifier (check digit, returns null on mismatch), date (6-digit length, throws on invalid date), alpha. |
| `gs1_decompose_extended` | `88-135` | `gs1DecomposeExtended` | **Ported, verified** for the Odoo extended-barcode cases; returns null when decomposition fails. |
| `parse_nomenclature_barcode` override | `137-140` | `parseGs1NomenclatureBarcode` | **Ported**: delegates to `gs1DecomposeExtended` only for GS1 nomenclatures. |
| `_preprocess_gs1_search_args` | `142-205` | none | **Gap**: the domain rewriting helper is not ported. |

### `barcode.rule` (`models/barcode_rule.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_default_encoding` | `9-10` | `GS1_ENCODING` | **Ported** as the constant `gs1-128`; the context-dependent default is the caller's. |
| `encoding` selection_add | `12-13` | `GS1_ENCODING` | **Ported**. |
| `type` selection_add | `14-26` | `GS1_RULE_TYPES` | **Ported**. |
| `gs1_content_type` selection | `27-36` | `GS1_CONTENT_TYPES` | **Ported**. |
| `gs1_decimal_usage`, `associated_uom_id` fields | `37-40` | `BARCODE_RULE_FIELDS` | **Ported** as the field list; schema is out of scope. |
| `is_gs1_nomenclature` (related) | `41` | `BARCODE_NOMENCLATURE_FIELDS` | **Ported** as the field list. |
| `_check_pattern` (GS1 branch) | `42-46` | `checkGs1RulePattern` | **Ported** for regex validity and the two-group requirement. |

### JavaScript (`static/src/js/`)

| Odoo 20 symbol | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `FNC1_CHAR` | `barcode_parser.js:4` | `FNC1_CHAR` | **Ported**. |
| `barcodeNomenclatureFields` patch | `barcode_parser.js:7-12` | `BARCODE_NOMENCLATURE_FIELDS` | **Ported**. |
| `barcodeRuleFields` patch | `barcode_parser.js:13-18` | `BARCODE_RULE_FIELDS` | **Ported**. |
| `gs1_date_to_date` | `barcode_parser.js:22-46` | `gs1DateToDate` | **Ported**. |
| `parse_gs1_rule_pattern` | `barcode_parser.js:53-90` | `parseGs1RulePattern` | **Ported**. |
| `gs1_decompose_extended` | `barcode_parser.js:97-135` | `gs1DecomposeExtended` | **Ported**. |
| `parseBarcodeNomenclature` override | `barcode_parser.js:141-147` | `parseGs1NomenclatureBarcode` | **Ported**. |
| `cleanBarcode` | `barcode_parser.js:154-161` | `cleanBarcode` | **Ported**. |
| `_convertGS1Separators` | `barcode_parser.js:168-175` | `convertGs1Separators` | **Ported**. |
| `isValidEpcFormat` | `epc_utils.js:158-168` | `isValidEpcFormat` | **Ported, verified**. |
| `decode` | `epc_utils.js:170-225` | `decode` | **Ported, verified** for the Odoo EPC decode cases (SGTIN-96/198, SSCC-96, SGLN-96/195, URI and barcode formats, unrecognized and non-hex input). |
| `getGs1Checksum` | `epc_utils.js:136-156` | `getGs1Checksum` | **Ported**. |
| EPC model constants (`SCHEME_TEMPLATE`, `FIELD_TEMPLATE`, `PARTITION`) | `epc_model.js` | `SCHEME_TEMPLATE`, `FIELD_TEMPLATE`, `PARTITION` | **Ported**. |

## Verified versus unknown

**Verified** by `packages/addon-barcodes-gs1-nomenclature/tests/` (12 tests across
three files): the GS1 date conversion, two extended-barcode decompositions and
the EPC decode cases. Expected values are transcribed from the Odoo source and
the named Odoo tests; no differential run against a live Odoo is included.

**Unknown**: ORM compute/store/depends wiring, `rule_ids` ordering and cache
invalidation, record rules and access rights, the data file's default
nomenclature and rules, `ondelete` behavior, translations of the error
messages, storage of the `gs1_separator_fnc1` field, views/assets/controllers,
and the barcode scanning frontend. The UPC/EAN conversion branches are handled
by the base `addon-barcodes` package.

## Gaps

- `barcode.nomenclature._preprocess_gs1_search_args` is not ported.
- `barcode.rule._default_encoding` is only ported as the `gs1-128`
  constant; the context-dependent default is the caller's.
- `_convertGS1Separators` is ported as a plain string replacement, but the
  separator regex is compiled by the caller.

## Evidence

`odoo-old/addons/barcodes_gs1_nomenclature/models/barcode_nomenclature.py`,
`barcode_rule.py`,
`odoo-old/addons/barcodes_gs1_nomenclature/static/src/js/barcode_parser.js`,
`epc_utils.js`, `epc_model.js`,
`odoo-old/addons/barcodes_gs1_nomenclature/tests/test_barcodes_gs1_nomenclature.py`,
`odoo-old/addons/barcodes_gs1_nomenclature/static/src/js/tests/barcode_parser.test.js`,
`odoo-old/addons/barcodes_gs1_nomenclature/static/src/js/tests/epc_utils.test.js`,
and the tests under `packages/addon-barcodes-gs1-nomenclature/tests/`.
