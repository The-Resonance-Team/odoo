# Base address extended

## Scope

Odoo 20 `base_address_extended` extends addresses with structured street
fields (`street_name`, `street_number`, `street_number2`), a `res.city`
model and a `res.country.enforce_cities` flag. This slice adds the pure
behavior in `packages/addon-base-address-extended`: one root entry point,
`packages/addon-base-address-extended/index.ts`, with `lib/` private. Tests
import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-base-address-extended` sits in tier 1 next to
`addon-base`, whose `res.partner` and `res.country` it extends.

The street splitter is not defined in the addon: `res.partner` imports
`street_split` from `odoo.tools.business_data`. Both the helper and the addon
methods that call it are mapped below.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`. Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-base-address-extended` and
unit-tested; it does not mean the ORM wiring, computes/stores, SQL, access
rules or DML around it are ported.

## Method mapping

### `odoo.tools.business_data` street splitter

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_ADDRESS_REGEXES` | `business_data.py:6-30` | private regexes in `lib/street.ts` | **Ported**. Python's `(?(comma)|...)` conditional is emulated by two ordered alternatives (comma branch first, then the no-comma branch with its lookahead) so the backtracking order is preserved. |
| `street_split` | `business_data.py:101-116` | `splitStreet` | **Ported**, verified with all 14 vectors of `test_partner_create`, the empty street, and null/undefined input. |

### `res.partner` (`models/res_partner.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `street_name`, `street_number`, `street_number2` fields | `10-15` | none | **Out of scope**: schema, already storage work. |
| `city_id`, `country_enforce_cities` fields | `17-18` | none | **Out of scope**: schema. |
| `_address_fields` | `20-22` | none | **Out of scope**: ORM field list. |
| `_inverse_street_data` | `24-30` | `joinStreet` | **Ported**, verified with the 14 expected computed streets of `test_partner_create` and with missing parts. The write to `partner.street` is the caller's. |
| `_compute_street_data` | `32-37` | `splitStreet` | **Ported** through the same helper; the per-record `partner.update(...)` loop is the caller's. Verified by the split vectors. |
| `_get_street_split` | `39-45` | none | **Out of scope**: trivial field accessor. |
| `_onchange_city_id` | `47-58` | `planCityOnchange` | **Ported** for the decision: city name always, state when set, zip unless the parent already shares the city and zip, and the clearing branch only for an existing record. Verified for each branch, including the parent zip guard from `test_parent_zip`. The writes are the caller's. |
| `_onchange_country_id` | `60-64` | `clearsCityOnCountryChange` | **Ported** for the decision: a set country that differs from the city's country clears the city. Verified for the same, different, missing country and missing city country. The `super()` call and the write are the caller's. |
| `_get_res_city_by_name` | `66-78` | none | **Out of scope**: ORM search, `sudo` and access behavior. |

### `res.city` (`models/res_city.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `name`, `zipcode`, `country_id`, `country_code`, `state_id` fields | `12-16` | none | **Out of scope**: schema and related field. |
| `_compute_display_name` | `18-26` | `computeCityDisplayName` | **Ported**, verified for a city with and without a zip, the `formatted_display_name` context with and without a state, the plain context with a state, and an empty zip. The addon has no Odoo test for this compute; expected values are transcribed from the source branches. |

### `res.country` (`models/res_country.py`)

| Odoo 20 field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `enforce_cities` | `9-12` | none | **Out of scope**: schema. |

## Verified versus unknown

**Verified** by `packages/addon-base-address-extended/tests/` (49 tests across
three files): every `test_partner_create` street vector for both the split and
the join direction, empty and missing street input, each `res.city` display
name branch, each `_onchange_city_id` branch (including `test_parent_zip`) and
each `_onchange_country_id` branch. Expected values are transcribed from the
Odoo source and the named Odoo tests; no differential run against a live Odoo
is included.

**Unknown**: ORM compute/store/depends wiring and recompute triggers, the
multi-record loops and recordset equality, `_origin` beyond a boolean input,
translations of the display name, the `_get_res_city_by_name` search and its
`sudo`/`is_public` behavior, company-dependent context, views, security rules
and DML. The regex port uses JavaScript `\s`, which includes `\ufeff` while
Python's does not; behavior for that character and other exotic Unicode
whitespace is unknown. Astral characters are matched by code point (`u` flag)
like Python, but no such vector is tested.

## Intentional differences

- Odoo's `False` is `null`; `planCityOnchange` returns only the fields to
  write instead of mutating a record.
- `_compute_street_data` maps to `splitStreet`; the ORM update loop stays in
  the caller.
- `_onchange_country_id` is reduced to the boolean `clearsCityOnCountryChange`;
  the `super()` call and the write stay in the caller.
- Record ids are `bigint` inputs supplied by the caller; no recordset is read.
- `_get_street_split` is not ported because it only reads three fields.

## Evidence

`odoo-old/odoo/tools/business_data.py`,
`odoo-old/addons/base_address_extended/models/res_partner.py`,
`models/res_city.py`, `models/res_country.py`,
`odoo-old/addons/base_address_extended/tests/test_street_fields.py`, and the
tests under `packages/addon-base-address-extended/tests/`.
