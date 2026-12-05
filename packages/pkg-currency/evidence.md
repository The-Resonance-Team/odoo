# Currency-rate slice: source, oracle and verification evidence

## Scope

`packages/pkg-currency` exposes two pure functions from `index.ts`:
`selectRate(rows, currency, root, day)` and
`convertUnrounded(amount, fromCurrency, toCurrency, rows, rootCompany, day)`.
`RateRow` carries canonical `bigint` currency and root-company identities,
a canonical `YYYY-MM-DD` day string, and a nullable `number` rate.
`company: null` means a global rate. `lib/select.ts`, `lib/types.ts` are
private; tests import only `../index`.

A second entry point, `float-round.ts` (`@odoo/pkg-currency/float-round`),
exports `floatRound`, `floatCompare`, `floatIsZero` and the `Precision` and
`RoundingMethod` types; code moved unchanged from `addon-uom`.

This is not a database adapter, service, or public API. The caller must
establish currency and company identities, check access, resolve the root
company, and validate the day. No rounding mode is added.

## Source evidence (read-only `../odoo-old`)

- `odoo/addons/base/models/res_currency.py:174-216` — `_get_rates` resolves
  the root company, takes the last rate with `name < date` ordered
  `company_id.id, name DESC` (`LIMIT 1`), then the earliest row with
  `company_id.id, name ASC` and no date filter. SQL `COALESCE` chooses
  `before.rate`, then `fallback.rate`, then `1.0`, while the date follows
  the `before` row first (`L205-211`).
- `res_currency.py:225-236` — `_compute_current_rate` sets
  `rate = currency_rate / to_currency_rate`, then
  `inverse_rate = 1 / currency.rate`.
- `res_currency.py:348-357` — `_get_conversion_rate` returns `1` for equal
  currencies, resolves the root company, and returns `inverse_rate`.
- `res_currency.py:359-378` — `_convert` returns `0.0` for a falsy amount
  and rounds only when `round=True`.
- `res_currency.py:433-439` — `NULLS NOT DISTINCT` uniqueness on
  `(currency_id, company_id, name)`; duplicate triples cannot exist.
- `res_company.py:190-194` — a root company's `root_id` is itself.

## Oracle provenance (hypotheses checked, not copied into this package)

Source: local disposable capture workspace `currency-rate-d1sxq6` (`REPORT.md`, `evidence.md`; not bundled in repo).
Two fresh, uniquely named disposable PostgreSQL 17 containers were created
for that staging work and removed after capture. Fresh databases used
`en_US`, no demo data and no country; Odoo source was mounted read-only.
Inputs were synthetic currencies `AAA`, `BBB`, `CCC`, a synthetic root and
child company, and synthetic rates around `2026-06-15`. No real Odoo data,
existing database, credential, data dump or copied source body is included
in this package. The staging script, raw logs and throwaway container
password stay outside the repository.

| Oracle case                                         | Observed                                             | Test     |
| --------------------------------------------------- | ---------------------------------------------------- | -------- |
| Same-day rate excluded from before candidate        | `2.0 @ 2026-06-14`                                   | A        |
| Same-day rate via earliest fallback                 | `9.0 @ 2026-06-15`                                   | A        |
| Company row beats newer global row                  | `3.0 @ 2026-06-10`                                   | B        |
| Child-company row outside root domain               | `2.0 @ 2026-06-14`; child-only yields `1.0`, no date | C        |
| Every rate after day uses earliest                  | `5.0 @ 2026-06-20`                                   | D        |
| Earliest fallback prefers company row               | `3.0 @ 2026-06-20`                                   | D2       |
| Missing currency                                    | `1.0`, no date                                       | E        |
| Conversion AAA→BBB / BBB→AAA / same                 | `2.0 / 0.5 / 1`                                      | F        |
| Null before-rate borrows earliest value, keeps date | `5.0 @ 2026-06-14`                                   | G        |
| `0.1 / 1.9`: `1/(from/to)` vs `to/from`             | `19.0` vs `18.999999999999996`                       | fidelity |
| `0.3 / 1.7`: `1/(from/to)` vs `to/from`             | `5.666666666666666` vs `5.666666666666667`           | fidelity |
| `_convert(-0.0)`                                    | `0.0`, positive sign                                 | fidelity |
| Duplicate `(currency, company, day)`                | impossible under Odoo's unique index                 | guard    |

Bun produced the same IEEE-754 values as Python for both tested pairs.
The earlier staging run recorded three red fidelity tests before
preserving the operation order and moving the zero branch first.

## Intentional deltas from the staged prototype

- Conceptual string currency/company ids became canonical `bigint` ids;
  a large id above the safe-integer range is tested.
- The empty-string company guard was removed: `bigint | null` cannot hold
  an empty id, and `null` no longer risks a string-key collision.
- Duplicate detection uses `Map<bigint | null, Set<string>>` instead of a
  JSON-string tuple, keeping bigint identity exact.
- Shared types live in `lib/types.ts` so value and type imports do not
  duplicate a module specifier; the repo's `import/no-duplicates:
prefer-inline` and the team rule against inline `type` imports are both
  satisfied without inline suppressions. Coordinator: the team rule's
  literal "never `import { type X }`" may deserve a rule update, since the
  repo lint config prefers it.

## Verification (CI-pinned Bun `/home/xiro/.npm/_npx/edf1ebb15ee97eea/node_modules/.bin/bun`)

Red before implementation, from repo root:
`bun test packages/pkg-currency/tests` → exit 1, `0 pass`, `2 fail`,
`2 errors` (`Cannot find module '../index'`). One interim run caught a
wrong expectation in a new bigint test (`20` vs `10` for equal rates); the
fixture was corrected, not the implementation.

Green after implementation, from repo root:
`bun test packages/pkg-currency/tests` → exit 0, `21 pass`, `0 fail`,
`24 expect() calls` across 2 files.

- `bun fmt packages/pkg-currency` → exit 0, 7 files.
- `bun fmt --check packages/pkg-currency` → exit 0.
- `bun lint --no-script --max-warnings=0 --allow-unsupported packages/pkg-currency` → exit 0.
- `bun check` from `packages/pkg-currency` → exit 0, no type errors in 3 files.
- `bun test --check packages/pkg-currency/tests` → exit 1 only because
  `@types/bun` is not linked at the repo root; `bun:test` cannot be
  resolved by the static checker. Runtime `bun test` passes. No package
  was installed and no lockfile changed to work around this.

No commit, stage, push, lockfile edit, formatter run outside this
directory, root-wide test run, database, or container was created or touched.

## Known limitations

1. No rounding and no Decimal: `convertUnrounded` is not Odoo's default
   `_convert` (`round=True`), and rounded monetary parity is not claimed.
2. `number` is float64; fidelity is asserted only for `1/2`, `2/1`, `1/1`,
   `0.1/1.9`, `0.3/1.7`, and zero cases. NaN-rate parity is not verified.
3. No database resolution, Prisma adapter, company-access check, currency
   existence check, root-company lookup, date parsing or public API.
4. Days are compared as already-canonical ISO strings; no timezone or
   date arithmetic is modeled. Odoo's transaction cache is not modeled.
5. BigInt identities are canonical generated ids, not Odoo `int4`; legacy
   mapping remains a future import task.
6. `bun check` covers source only; test static typechecking is blocked by
   the missing root `@types/bun` link described above.

## Current documentation

The scope and evidence for the pure currency-rate selection slice are recorded in [the compatibility ledger](../../docs/diff/currency-uom.md) and [the money-compatibility ADR](../../docs/adr/0001-odoo-money-compatibility.md). The code and tests remain authoritative for the current entry points and vector coverage.
