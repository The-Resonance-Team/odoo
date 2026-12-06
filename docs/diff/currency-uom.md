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
prices, rounding, comparison, packaging quantities, and derived factors. It
uses canonical `BigInt` identities, requires callers to resolve factors and
rounding precision, and fails closed on invalid inputs. The synthetic fixtures
in `packages/addon-uom/tests/fixtures/` cover direct float operations, method
stand-ins, and actual Odoo methods called with synthetic records. The latter
do not exercise a full ORM registry. Error classes differ from Python; zero
relative factors are rejected even where the source computation could multiply
them. Database resolution, hierarchy maintenance, access checks, defaults,
imports, addon overrides, and endpoints remain unimplemented.

Evidence: `odoo-old/addons/uom/models/uom_uom.py:67-73,114-199`,
`odoo-old/odoo/tools/float_utils.py:21-53,72-153,170-260`, and the synthetic
fixtures and tests under `packages/addon-uom/tests/`. Status: verified only for
the listed synthetic cases, not general UOM or ORM parity.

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
