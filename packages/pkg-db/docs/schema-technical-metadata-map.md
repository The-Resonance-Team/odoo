# Technical metadata schema coverage

This slice maps storage metadata from the base Odoo 20 snapshot and source. It
does not recreate Odoo's Python registry, install addons, create customer-defined
`x_` fields, execute compute code, evaluate domain expressions, or grant access.
Evidence: `odoo-old/odoo/addons/base/models/ir_model.py`,
`ir_config_parameter.py`, `ir_access.py`, and
`schema/snapshots/prisma/schema.prisma` at the recorded source commit.

| Odoo model or relation      | Rewrite model            | Mapped fields                                                                                                                                                                                                                                                                                                                   | Deferred                                                                                                                                    |
| --------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `ir.model`                  | `ModelMetadata`          | Translated name, unique technical model name, order, state, fold field, info/explanation, abstract/transient flags, timestamps.                                                                                                                                                                                                 | Runtime model creation/deletion, computed counts/modules/inherited lists, model-name validation, and registry reflection.                   |
| `ir.model.fields`           | `ModelFieldMetadata`     | Canonical model FK, model/field names, relation metadata, self-relations, translated description/help, type, copy/required/read-only/index/translation/company flags, size/state/delete/domain/group/selectable flags, relation table/columns, compute/dependencies/store/currency fields, HTML sanitization flags, timestamps. | Python compute code execution, field synchronization, schema mutation, domains, computed relation fields, access, and property definitions. |
| `ir.model.fields.selection` | `ModelFieldSelection`    | Canonical field, unique value, translated label, sequence, timestamps.                                                                                                                                                                                                                                                          | Selection reflection and addon-extended selection behavior.                                                                                 |
| `ir.model.inherit`          | `ModelInheritance`       | Canonical extending/inherited model IDs and optional delegation field.                                                                                                                                                                                                                                                          | Python MRO reflection, module XML IDs, and cycle semantics.                                                                                 |
| `ir_model_fields_group_rel` | `ModelFieldRole`         | Canonical field/role membership.                                                                                                                                                                                                                                                                                                | Field-level authorization; a stored role link grants nothing.                                                                               |
| `ir.model.data`             | `ExternalIdentifier`     | Module/name, unique external identifier, model name, nullable BigInt record ID, non-update flag, timestamps.                                                                                                                                                                                                                    | Runtime record resolution, cache invalidation, data imports, and legacy-ID mapping.                                                         |
| `ir.config_parameter`       | `ConfigurationParameter` | Unique key and nullable stringified value, timestamps.                                                                                                                                                                                                                                                                          | Typed getters/setters, defaults, cache invalidation, protected-key behavior, secret migration, and authorization.                           |
| `ir.access`                 | `AccessRule`             | Name, active flag, canonical model and optional role, operation string, inert Python domain text, non-translated HTML note, timestamps.                                                                                                                                                                                         | Domain conversion/evaluation, permission semantics, computed kind/standard/CRUD fields, validation, and fail-closed enforcement.            |

`ModelFieldMetadata` retains Odoo's uniqueness of a field name within a model
and the source PostgreSQL checks for non-negative size, source `manual` field
names, and external IDs without spaces. Those checks are metadata integrity
checks only. They do not implement the static-first addon set and do not
authorize runtime `x_` field creation. The source's generated analytic-plan
fields remain a separate unresolved design problem.

`ir.model.constraint` and `ir.model.relation` are not mapped because their
required `ir.module.module` dependency is not yet represented and because
their main behavior is reflecting and removing PostgreSQL objects. `ir.default`
storage is mapped in `packages/pkg-db/docs/schema-embedded-actions-defaults-map.md`, but Python
value conversion, field access checks, scope semantics, and cache behavior remain
unimplemented. Actions, cron, views, embedded actions, and exports are mapped in
their respective schema guides; mail servers, attachment storage, and user
security records remain outside this slice.

The migration is additive. It does not execute stored Python or domain
expressions and does not import Odoo registry rows. `AccessRule.note` is text,
matching the snapshot and `fields.Html` without `translate=True`; it does not
store translated JSON. Its corrective migration locks `AccessRule` against
writes, preflights all existing values, and aborts unless each non-SQL-null JSONB
value is a JSON string. The lock is held through conversion and commit, so a
concurrent invalid insert cannot slip between validation and conversion. String
contents and SQL NULL are preserved without conflating JSON null or other JSON
types. Integration tests verify canonical metadata relations, uniqueness, source
checks, successful conversion, full rollback on rejected data, and the two-client
lock race. They do not prove registry, import, authorization, or Odoo business
behavior.

## Modern rewrite (migration `20261128400000_modern_technical_product`)

Ids are `GENERATED ALWAYS AS IDENTITY` and timestamps are `timestamptz(6)`. CHECK
constraints cover `ModelMetadata.state`, `ModelFieldMetadata.state`, `.translate` and
`.on_delete`. `ModelFieldMetadata.field_type` stays open (`base_sparse_field` extends
it). The redundant indexes `ModelFieldMetadata_technical_model_name_idx` and
`ModelFieldSelection_field_id_idx` are dropped; the unique keys cover them. Details, evidence and status: [the modern schema ledger](../../../docs/diff/modern-schema-rewrite.md#modern-schema-rewrite-technical-metadata-and-products-migration-20261128400000_modern_technical_product).
