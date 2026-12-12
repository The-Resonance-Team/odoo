# HR address extended

## Scope

Odoo 20 `hr_address_extended` extends `hr.version` with a private address
city (`private_city_id`, plus the related `private_country_enforce_cities`)
and makes the `hr.employee` private-city onchange delegate to the version
inverse. This slice adds the pure behavior in
`packages/addon-hr-address-extended`: one root entry point,
`packages/addon-hr-address-extended/index.ts`, with `lib/` private. Tests
import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-hr-address-extended` sits in tier 2 next to
`addon-hr`, whose `hr.version` it extends, and above
`addon-base-address-extended`, whose `res.city` values it reads as the
shared `CityValue` type (the only declared workspace dependency). The port
takes the other values as plain inputs, so `addon-hr` is represented by the
tier order, not an import.

The `hr_version.private_city_id` column already exists as a `pkg-db` sidecar
(`packages/pkg-db/prisma/models/hr_address_extended/sidecars.prisma`); this
slice ports the Python-level decision, not the compute/store wiring around it.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`. Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-hr-address-extended` and
unit-tested; it does not mean the ORM wiring, computes/stores, SQL, access
rules or DML around it are ported.

## Method mapping

### `hr.version` (`models/hr_version.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `private_city_id` field | `7-13` | none | **Out of scope**: schema and ORM field (compute, inverse, store, index, domain, groups, tracking). Storage is the `pkg-db` sidecar above. |
| `private_country_enforce_cities` field | `14-15` | none | **Out of scope**: related field read (`private_country_id.enforce_cities`), no decision to port. |
| `_compute_private_city_id` | `17-21` | `computePrivateCityId` | **Ported**: clears the city only when the city and the version state are set and the city's state differs, including a city without a state against a set state (Odoo compares recordsets). The write is the caller's. Evidence: `tests/private-city.test.ts`; no Odoo test covers this compute, so expected values are derived from the source branches. |
| `_inverse_private_city_id` | `23-28` | `planPrivateCityInverse` | **Ported**: a set city plans its state, name and zip (missing state or zip planned as null, Odoo's False); no city plans no write. Verified with the "Kiwi center" city of the three Odoo tests below. The writes are the caller's. |

### `hr.employee` (`models/hr_employee.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_onchange_private_city_id` | `7-9` | `planPrivateCityInverse` | **Ported** as the delegation itself: the onchange only calls `self.version_id._inverse_private_city_id()`. Resolving `self.version_id` is the caller's. Verified through the same plan, including the new-employee form case. |

## Verified versus unknown

**Verified** by `packages/addon-hr-address-extended/tests/` (9 tests in one
file): the compute keeps a same-state city, clears a different-state city,
keeps the city without a version state, keeps a stateless city when the
version has no state, clears a stateless city against a set state, and stays
empty without a city; the inverse plans state, name and zip
for the city used by `test_onchange_private_city_id_fills_state_new_employee`
(`test_hr_version.py:25-32`),
`test_onchange_private_city_id_fills_state_existing_employee` (`35-44`) and
`test_write_private_city_id_fills_state` (`47-52`), plans null for a missing
state or zip, and plans no write without a city. Expected values are
transcribed from the Odoo source and the named Odoo tests; no differential run
against a live Odoo is included.

**Unknown**: ORM compute/store/depends/inverse wiring and recompute triggers,
the multi-record loops and recordset equality, the form onchange transport and
the `write()` path that the Odoo tests exercise (only the decision is ported),
the `private_country_enforce_cities` related field, the city domain against
country and state, groups and access rights, tracking, views, translations and
DML.

## Intentional differences

- Odoo's `False` is `null`; ids are `bigint` supplied by the caller.
- Functions return the value to write or a plan of writes instead of mutating
  a record.
- `_onchange_private_city_id` is not a separate function: it delegates to the
  version inverse, so the port maps it to the same entry point.

## Evidence

`odoo-old/addons/hr_address_extended/models/hr_version.py`,
`models/hr_employee.py`,
`odoo-old/addons/hr_address_extended/tests/test_hr_version.py`, and the tests
under `packages/addon-hr-address-extended/tests/`.
