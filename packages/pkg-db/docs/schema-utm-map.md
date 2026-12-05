# UTM storage map

This slice stores a small, non-tax subset of the `utm` addon, another explicit
dependency of `sale`. It does not read or write tracking cookies, create HTTP
endpoints, perform marketing actions, resolve legacy IDs, or imply permissions.
Stored names and titles are inert.

## Evidence profile

- Odoo source: `/home/xiro/workspace/odoo-rewrite/odoo-old`, commit
  `67611077d3eee3553491e6e6a8afe5d538dbeb7b`; `utm/__manifest__.py` depends on
  `base` and `web`.
- Reference database: fresh isolated Docker `postgres:17`, server
  `PostgreSQL 17.12 (Debian 17.12-1.pgdg13+1)`, image digest
  `sha256:97fb53376be3e4fb1a8a61421daa69dcc3bf2fa39bda3259f5245f9a455af1a9`,
  initialized with `-i utm,sales_team --without-demo=True --no-http
--stop-after-init` and a separate temporary filestore. No existing Odoo
  database, snapshot, or credential was touched.
- Installed addons: exactly 30 — the 28-addon `mail` profile plus `sales_team`
  and `utm` (with their dependencies auto-installed). This is **not a
  utm-only profile** and is distinct from the 29-addon sales-team profile;
  profile extensions are not attributed to `utm`.
- Sanitized evidence: `utm-ref.sql` and `packages/pkg-db/docs/evidence/utm-ref-pg17.txt` in
  `packages/pkg-db/docs/evidence/` — addon list, registry
  fields, physical columns, named constraints, indexes, foreign keys, counts,
  and the `res_users.sale_team_id` FK. No data dump, authentication record,
  personal data, or credential.

## Mapped storage

| Odoo source    | Rewrite model | Mapped fields and constraints                                                                                                                                                           |
| -------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `utm.campaign` | `UtmCampaign` | Non-translated required unique `name`, translated JSONB `title`, required canonical `User` and `UtmStage` FKs (`RESTRICT`), nullable active/auto/color, timestamps, named UNIQUE(name). |
| `utm.stage`    | `UtmStage`    | Translated JSONB required name, nullable sequence, timestamps.                                                                                                                          |
| `utm.medium`   | `UtmMedium`   | Non-translated required unique name, nullable active, timestamps, named UNIQUE(name).                                                                                                   |
| `utm.source`   | `UtmSource`   | Non-translated required unique name, timestamps, named UNIQUE(name).                                                                                                                    |
| `utm.tag`      | `UtmTag`      | Translated JSONB required unique name, nullable color, timestamps, named UNIQUE(name).                                                                                                  |
| `utm_tag_rel`  | `UtmTagRel`   | Composite PK over the source columns `(tag_id, campaign_id)` and source reverse index.                                                                                                  |

`utm.mixin` is abstract. No stand-alone mixin table was created and no
campaign identity is duplicated for models that will later inherit its fields.
There is no `UtmMixin` Prisma model.

## Join ordering and constraints

The source declares `tag_ids = fields.Many2many('utm.tag', 'utm_tag_rel',
'tag_id', 'campaign_id', ...)`. Odoo's first column argument belongs to the
current model (`utm.campaign`) and the second to the comodel (`utm.tag`), so the
captured physical mapping is inverted relative to the column names: source
`utm_tag_rel.tag_id` references `utm_campaign(id)` and source
`utm_tag_rel.campaign_id` references `utm_tag(id)`, both `CASCADE`.

Migration `20261128330000` initially reproduced that physical inversion. Its
Prisma relation names made the quirk explicit in comments but **did not make the
API safe**: passing a tag ID to `tagId` and a campaign ID to `campaignId` could
silently connect the wrong rows when both IDs existed in both tables. This was
a review finding, not a solved problem. Successor migration
`20261128340000_utm_semantic_join_columns` renames the physical columns
losslessly through a temporary name, so each existing FK keeps its original
values and target:

| Source legacy column      | Source FK target   | Target column | Target Prisma field       | Target FK target |
| ------------------------- | ------------------ | ------------- | ------------------------- | ---------------- |
| `utm_tag_rel.tag_id`      | `utm_campaign(id)` | `campaign_id` | `campaignId` / `campaign` | `UtmCampaign`    |
| `utm_tag_rel.campaign_id` | `utm_tag(id)`      | `tag_id`      | `tagId` / `tag`           | `UtmTag`         |

No link value is reinterpreted or overwritten; only names change. The target
primary key is semantically ordered `(campaign_id, tag_id)` and the reverse
index is `(tag_id, campaign_id)`, both asserted from the catalog. Cascade
behavior is unchanged. The snake_case guard permits these semantic names
(`campaignId` -> `campaign_id`, `tagId` -> `tag_id`) and no team rule requires
matching Odoo's confusing physical names. Populated upgrade tests use
overlapping IDs with asymmetric links (campaign 11 -> tag 22, campaign 22 ->
tag 11) to prove the association survives the rename; the Prisma API is then
used naturally with `campaignId` and `tagId`.

The captured schema has named `UNIQUE` constraints on campaign/medium/source
name and on translated tag name, not merely unique indexes. Each rewrite
unique index is reused by a named `ADD CONSTRAINT ... UNIQUE USING INDEX` in
migration `20261128330000_base_utm`, so `ON CONFLICT ON CONSTRAINT` behaves as
in Odoo. No Python-only validation is turned into SQL: there are no SQL defaults
for sequence, active, or color, and Odoo's ORM defaults are not implemented.

## Physical types and nullability

Translated fields (`UtmCampaign.title`, `UtmStage.name`, `UtmTag.name`) are
stored as JSONB; non-translated names are plain strings (PostgreSQL `varchar`
in source, `text` in the rewrite's established unbounded-string mapping).
Nullable columns remain nullable with no injected defaults. IDs are generated
BigInt values; no legacy Odoo integer is copied as a target identity. Source
`RESTRICT`/`CASCADE` delete rules are reproduced and tested.

## Deferred

Not implemented: tracking-cookie parsing, HTTP endpoints, marketing actions,
unique-name ORM generation, legacy ID resolution/import, permissions, and all
Sales behavior. No ownership of inherited UTM fields on future models is
assumed. This is partial storage, not a complete `utm` addon.

Migration `20261128330000_base_utm` is additive and preserves every prior row,
sales-team link, mail activity, and unresolved paper-format reference.
Migration `20261128340000_utm_semantic_join_columns` is transactional and
renames only columns/constraints/indexes, preserving all link rows. Evidence
and rollback are covered in `tests/utm-upgrade.integration.ts` and
`tests/utm-semantic-join-upgrade.integration.ts`; natural Prisma API usage is
covered in `tests/utm.integration.ts`.

## Modern rewrite (migration `20261128430000_modern_sales_utm`)

Ids are `GENERATED ALWAYS AS IDENTITY`; timestamps are `timestamptz(6)`. `UtmCampaign.title`, `UtmStage.name` and `UtmTag.name` must be JSON objects. `UtmCampaign.user_id` and `.stage_id` gain indexes. Details: [the modern schema ledger](../../../docs/diff/modern-schema-rewrite.md#modern-schema-rewrite-sales-team-and-utm-migration-20261128430000_modern_sales_utm).
