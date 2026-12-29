# Sparse fields

## Scope

Odoo 20 `base_sparse_field` makes a field "sparse": its value lives in a shared
`Serialized` field instead of its own column, which circumvents PostgreSQL's
column limit for tables with many mostly-null fields. This slice adds the pure
behavior in `packages/addon-base-sparse-field`: one root entry point,
`packages/addon-base-sparse-field/index.ts`, with `lib/` private. Tests import
only that root file. `addon-base-sparse-field` imports no other addon, so it
sits in tier 1 of `.dependency-cruiser.cjs`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/base_sparse_field/`). Line numbers are that
checkout's.

"Ported" means the pure decision is in `addon-base-sparse-field` and
unit-tested; it does not mean the ORM field objects, recordsets, storage or SQL
around it are ported. The addon's Python is 202 lines: `models/fields.py` (96)
and `models/models.py` (102), plus the 41-line test.

## Method mapping

### `models/fields.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `monkey_patch` | `9-16` | none | **Out of scope**: binds methods onto `fields.Field` at import time; the caller binds the `compute`/`inverse` markers. |
| `fields.Field.sparse` default | `36` | `FieldAttrs.sparse` | **Ported** as an optional attribute; absent means not sparse. |
| `_get_attrs` | `39-48` | `applySparseFieldAttrs` | **Ported, verified**: a sparse field is unstored, uncopied by default, computed, and inverted unless readonly; an explicit `copy` is kept; a non-sparse field is returned unchanged (`tests/attrs.test.ts`). |
| `_compute_sparse` | `51-57` | `computeSparseValue` | **Ported, verified** for the mapping lookup and the relational `exists` hook (`tests/value.test.ts`). The record reads and `record[name].exists()` are the caller's. |
| `_inverse_sparse` | `60-71` | `inverseSparseValue` | **Ported, verified** for append, replace, removal on a falsy value and the no-change cases, following `test_sparse` `:23-33` (`tests/value.test.ts`). `convert_to_read` and the ORM write are the caller's. |
| `Serialized` metadata | `78-83` | `SERIALIZED_FIELD_TYPE`, `SERIALIZED_COLUMN_TYPE`, `SERIALIZED_PREFETCH` | **Ported, verified** as constants (`tests/serialized.test.ts`). |
| `convert_to_column_insert` | `85-86` | `serializedToColumn` | **Ported, verified**: a column insert uses the cache format (`tests/serialized.test.ts`). |
| `convert_to_cache` | `88-90` | `serializedToCache` | **Ported, verified**: a mapping is JSON encoded, other text is kept, nothing becomes null (`tests/serialized.test.ts`). |
| `convert_to_record` | `92-93` | `serializedToRecord` | **Ported, verified**: cached text decodes to a mapping and nothing to an empty mapping, including the initial `record.data` of `test_sparse` `:12` (`tests/serialized.test.ts`, `tests/value.test.ts`). |
| `fields.Serialized = Serialized` | `96` | none | **Out of scope**: field class registration. |

### `models/models.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `Base._valid_field_parameter` | `12-13` | `isSparseFieldParameter` | **Ported, verified**: `sparse` is accepted, other names are the caller's to accept (`tests/attrs.test.ts`). |
| `ttype` selection | `19-21` | `SERIALIZED_FIELD_TYPE` | **Ported, verified** as the `serialized` selection value; the selection registration and `ondelete` map are out of scope. |
| `serialization_field_id` | `22-27` | `serializationFieldDomain` | **Ported, verified** for the domain: a serialized field of the same model (`tests/ir-model-fields.test.ts`). The many2one storage, `ondelete` and help text are out of scope. |
| `write` | `29-39` | `validateSparseFieldWrite` | **Ported, verified** for the rename guard, the storing-system guard, an allowed write, a non-sparse rename and the first offending field (`tests/ir-model-fields.test.ts`). Odoo raises `UserError`; the port returns the error with Odoo's English message. |
| `_reflect_fields` | `41-82` | `planSerializationFieldUpdates` | **Ported, verified** for grouping updates by target id, skipping already-correct rows, clearing a stale storing system and reporting a missing serialization field (`tests/ir-model-fields.test.ts`). The SQL, the grouped updates and `pool.post_init` are the caller's. |
| `_instanciate_attrs` | `84-89` | `applySerializationFieldAttrs` | **Ported, verified** for attrs with a serialization field, without one, null and empty (`tests/ir-model-fields.test.ts`). Browsing the many2one is the caller's. |
| `Sparse_FieldsTest` | `92-102` | `SPARSE_TEST_MODEL`, `SPARSE_TEST_FIELDS`, `SPARSE_TEST_SELECTION` | **Ported, verified** as the field list, types, selection map and partner relation (`tests/test-model.test.ts`). The transient model registration is out of scope. |

### `tests/test_sparse_fields.py`

| Odoo 20 test | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `TestSparseFields.test_sparse` | `9-41` | `tests/value.test.ts`, `tests/serialized.test.ts`, `tests/ir-model-fields.test.ts` | **Ported, verified** for the pure expectations: the empty initial value, per-write growth of the mapping, read-back, removal on `False`, and every sparse field targeting `data`. The recordset writes/reads and the `ir.model.fields` database reflection are out of scope. |

## Gaps

- **ORM field layer**: the monkey patch of `fields.Field`, the `fields.Serialized` alias and method binding. The package returns attribute markers instead.
- **Storage**: the `ir.model.fields` `serialized` selection and its `ondelete` map, the `serialization_field_id` many2one (storage, cascade, help), the `Serialized` text column and prefetch flag, the `sparse_fields.test` transient table and its `res.partner` many2one.
- **Reflection SQL and DML**: `SELECT ... FROM ir_model_fields`, the grouped `UPDATE`, `self.browse` and `pool.post_init`. Only the grouping and error decisions are ported.
- **Recordset mechanics**: `record[self.sparse]`, `record[self.name]`, `convert_to_read` per field type, `exists()`, multi-record loops and the cache/inverse write. The package takes plain values and an optional `exists` hook.
- **Non-JSON values**: Odoo passes `json_default` (dates, datetimes, `Decimal`, recordsets, ...) to `json.dumps`. The port expects JSON-serializable values; a caller with richer values must encode them first.
- **Views and security**: `views/views.xml` and `security/ir.access.csv`.
- **Translations**: the `UserError` messages are Odoo's English source text; the caller translates them.

## Intentional differences

- Python `False`/`None` are `false`/`null`/`undefined`; a missing mapping key is `undefined` instead of `None`.
- `inverseSparseValue` returns a new mapping and a `changed` flag instead of mutating the dict and reassigning it only on change.
- Equality is `===` where Python uses `!=`. Sparse values are scalars (booleans, numbers, strings, ids), for which both agree; object values would compare by identity.
- Python treats empty containers as falsy and JavaScript does not. Sparse convert-to-read values are scalars, so the port keeps the scalar behavior.
- `validateSparseFieldWrite` returns the first error instead of raising `UserError`. Odoo raises `KeyError` when only `serialization_field_id` changes on a sparse field; the port reports the rename guard.
- `planSerializationFieldUpdates` throws an explicit `Error` when a model field has no reflected row; Odoo raises a bare `KeyError`.

## Evidence

`odoo-old/addons/base_sparse_field/models/fields.py`,
`odoo-old/addons/base_sparse_field/models/models.py`,
`odoo-old/addons/base_sparse_field/tests/test_sparse_fields.py`, and the 38
tests under `packages/addon-base-sparse-field/tests/`. Expected values are
transcribed from the Odoo source and the named Odoo test; no differential run
against a live Odoo is included.
