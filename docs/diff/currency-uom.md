# Currency and unit-of-measure behavior

## Unit of measure storage

Odoo's `uom.uom` stores a translated name, a relative unit, and conversion
factors, and computes conversions and other values through its ORM. The
rewrite has source-backed storage and the non-zero factor SQL check, but does
not compute stored factors, hierarchy maintenance, or defaults. Separate pure
conversion and rounding functions are described below; they are not wired to
the database or ORM. Installed physical-schema and behavioral parity are not verified.
Evidence: `odoo-old/addons/uom/models/uom_uom.py`; see
`packages/pkg-db/docs/schema-uom-map.md`.

## Pure unit conversion and rounding

`packages/addon-uom` implements source-backed calculations for quantities,
prices, rounding, comparison, packaging quantities, derived factors, factor
validation, and the `parent_path` hierarchy check. It has one root entry point,
`packages/addon-uom/index.ts`; `lib/conversion.ts` stays private. It uses
canonical `BigInt` identities, requires callers to resolve factors and
rounding precision, and fails closed on invalid inputs. The synthetic fixtures
in `packages/addon-uom/tests/fixtures/` cover direct float operations, method
stand-ins, and actual Odoo methods called with synthetic records. The latter do
not exercise a full ORM registry. Error classes differ from Python; zero
relative factors are rejected even where the source computation could multiply
them. Database resolution, hierarchy maintenance, access checks, defaults,
imports, addon overrides, and endpoints remain unimplemented.

### Method mapping

Status is per method, not general parity. "Verified" means the listed cases were
checked against the Odoo method; "Unknown" means no evidence.

| Odoo 20 `uom.uom` method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_factor` | `uom_uom.py:68-73` | `deriveFactor(relativeFactor, parentFactor)` | **Ported, verified** for a root unit, a two-level hierarchy (fixture `D01`), a zero relative factor and a non-finite reference factor (boundary tests). Computes `relative_factor * reference.factor`, or `relative_factor` with no reference. The ORM compute/store wiring is unknown. |
| `_compute_factor` inverse (`factor` to `relative_factor`) | none in Odoo 20 | none | **Out of scope** (no such method in Odoo 20). There is no inverse compute method; `factor_inv` was removed with the categories in `28b69daefddb`. A caller that knows both factors divides. |
| `_check_factor` | `uom_uom.py:96-100` | `checkFactor(relativeFactor, hasRelativeUnit)` | **Ported, verified** by unit test. A unit without a reference unit must have relative factor 1.0; otherwise it throws Odoo's `UserError` text `"Reference unit of measure is missing."`. The constraint trigger and recordset iteration are ORM plumbing and unported. |
| `round` | `uom_uom.py:114-117` | `roundProductUnit(value, digits, roundingMethod)` | **Already covered, verified** for HALF-UP (default), UP, DOWN and HALF-EVEN (fixtures `R01`-`R06` and the ported round cases). The caller resolves the `decimal.precision` digits. |
| `_compute_quantity` | `uom_uom.py:142-172` | `computeQuantity(from, qty, to, options)` | **Already covered, verified** for UP, HALF-UP, HALF-DOWN and DOWN (the Q fixtures and the ported `test_20_rounding` matrix). Every rounding method is forwarded to `floatRound`; the default is UP and `round: false` skips rounding. `raise_if_failure` is unused by the Odoo 20 body and not exposed. |
| `_check_qty` | `uom_uom.py:174-190` | `checkQty(productQty, packagingUnit, productUnit, digits, roundingMethod)` | **Already covered, verified** for UP, HALF-UP and DOWN (fixtures `C01`-`C04` and ported `test_30_quantity` cases). The packaging quantity is computed with UP, then the ratio is rounded at 1.0 with the requested method. |
| `_compute_price` | `uom_uom.py:192-199` | `computePrice(price, from, to)` | **Already covered, verified** by the P fixtures and `test_10_conversion`. Factors run opposite to quantity and the result is never rounded. |
| Category restriction | removed | none | **Out of scope** (not applicable in Odoo 20). Odoo 20 removed `uom.category` in `28b69daefddb` and conversion performs no category check (fixtures `Q12`, `P08`). The docstring still mentions a category; the code does not. |
| `factor` / `factor_inv` relation | removed | none | **Out of scope** (not applicable in Odoo 20). Both fields are gone (`28b69daefddb`): `relative_factor` is user input and `factor` is the stored absolute factor. |
| `_has_common_reference` | `uom_uom.py:214-226` | `hasCommonReference(leftPath, rightPath)` | **Ported, verified** for shared and unrelated paths. The hierarchy check that replaced categories: it takes Odoo `parent_path` strings and returns whether a leading segment is shared. `parent_path` maintenance is unported ORM plumbing, and its callers (stock, sale_timesheet, account) are outside this slice. |

### Rounding methods

Odoo's `test_uom.py` asserts only the UP case of `_compute_quantity`
(`test_20_rounding:46-47`, digits 0, 2 units into a 20-unit Score) and the DOWN
same-unit case of `_check_qty` (`test_30_quantity:53-59`). The port adds
HALF-UP and DOWN variants of the same scenarios in
`packages/addon-uom/tests/odoo-ported.test.ts`, with expected values obtained by
executing the real `UomUom` methods on synthetic stand-ins; they are marked
derived in the test, not asserted by Odoo. On the Score scenario (digits 0):
2 units give 1 with UP and 0 with HALF-UP and DOWN; 15 units give 1 with UP and
HALF-UP and 0 with DOWN. On the packaging scenario (Pack of 6 into units,
digits 2): 22.43 gives 24 with UP and HALF-UP and 18 with DOWN; 15 gives 18
with UP and HALF-UP and 12 with DOWN. HALF-EVEN is covered for
`roundProductUnit` only (fixture `R06`).

Evidence: `odoo-old/addons/uom/models/uom_uom.py:68-100,114-199,214-226`,
`odoo-old/addons/uom/tests/test_uom.py:18-59`,
`odoo-old/odoo/tools/float_utils.py:21-53,72-153,170-260`, and the synthetic
fixtures and tests under `packages/addon-uom/tests/`. Status: verified only for
the listed synthetic cases, not general UOM or ORM parity. Unknown: installed
database behavior, `decimal.precision` resolution, parent-path maintenance,
multi-record recordsets, access rules, defaults, imports, addon overrides, and
endpoints.

The `float_*` primitives (`floatRound`, `floatCompare`, `floatIsZero`) moved
unchanged to `packages/pkg-currency/lib/float-round.ts` and are exposed as
`@odoo/pkg-currency/float-round`. `addon-uom` imports and re-exports them, so
its public API and tests are unchanged. No behavior change.

## Pure currency-rate selection and conversion

`packages/pkg-currency` selects a rate using Odoo's strict-before, earliest,
and `1.0` fallback order and preserves the float operation order
`1 / (fromRate / toRate)` for unrounded conversions. It uses canonical
`BigInt` identities and rejects duplicate currency/company/day rows. It does
not resolve database records or root companies, check access or parse dates.

The `res.currency` amount helpers are also ported: `roundCurrency`
(`round`), `compareCurrencyAmounts` (`compare_amounts`),
`isCurrencyZero` (`is_zero`) and `convert` (the default rounded
`_convert`: the unrounded conversion then the target currency's `round`).
The caller supplies the currency rounding; the package holds no currency
records.

Evidence: `odoo-old/odoo/addons/base/models/res_currency.py:174-216,225-236,348-378,433-439`,
`odoo-old/odoo/addons/base/models/res_company.py:190-194`, and the focused
tests and synthetic-oracle provenance in `packages/pkg-currency/evidence.md`.
Status: source-backed and verified only for the listed cases; rounded monetary
and general ORM parity remain unverified.
