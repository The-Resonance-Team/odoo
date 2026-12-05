# Sales-team storage map

This slice stores a small, non-tax subset of the `sales_team` addon, an
explicit dependency of `sale`. It does not implement Sales behavior, team
selection, membership validation or synchronization, favorites UI, mail/chatter,
access control, import, or any multi-company rule. Stored names and selection
strings are inert.

## Evidence profile

- Odoo source: `/home/xiro/workspace/odoo-rewrite/odoo-old`, commit
  `67611077d3eee3553491e6e6a8afe5d538dbeb7b`; manifest `sales_team` depends on
  `base` and `mail`.
- Reference database: fresh isolated Docker `postgres:17`, server
  `PostgreSQL 17.12 (Debian 17.12-1.pgdg13+1)`, image digest
  `sha256:97fb53376be3e4fb1a8a61421daa69dcc3bf2fa39bda3259f5245f9a455af1a9`.
  Rewrite target remains PostgreSQL 19; this is evidence only.
- Initialization: `odoo-bin -d odoo_salesteam_ref --without-demo=True
--no-http --stop-after-init -i sales_team`, separate temp filestore, temporary
  Python 3.13.1 virtual environment, no existing Odoo database, snapshot, or
  credential touched.
- Exact installed addons (29, **not** sales-team-only): `api_doc`,
  `auth_passkey`, `auth_signup`, `auth_totp`, `auth_totp_mail`, `base`,
  `base_import`, `base_import_module`, `base_install_request`,
  `base_report_wkhtmltox`, `base_setup`, `bus`, `google_gmail`, `html_editor`,
  `iap`, `iap_mail`, `mail`, `mail_bot`, `microsoft_outlook`,
  `mysubscription`, `partner_autocomplete`, `phone_validation`,
  `privacy_lookup`, `rpc`, `sales_team`, `sms`, `web`, `web_tour`,
  `web_unsplash`. Extensions from `sms`, `mail`, or other installed addons are
  not attributed to `sales_team`; for example `discuss_gif_favorite` is not a
  sales-team table.
- Sanitized evidence: `salesteam-ref.sql` and `packages/pkg-db/docs/evidence/salesteam-ref-pg17.txt` in
  `packages/pkg-db/docs/evidence/` — addon names, registry
  fields, physical columns, constraints, indexes, foreign keys, and counts only.
  No data dump, authentication record, personal data, or credential.

## Mapped storage

| Odoo source              | Rewrite model      | Mapped fields and constraints                                                                                                                 |
| ------------------------ | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `crm.team`               | `SalesTeam`        | Required translated JSONB name, nullable sequence/active/color, company and team-leader FKs (`SET NULL`), timestamps, source company index.   |
| `crm.team.member`        | `CrmTeamMember`    | Generated BigInt ID, required team and user FKs (`CASCADE`), nullable active, timestamps, source team/user indexes. No membership unique key. |
| `crm.tag`                | `CrmTag`           | Required translated JSONB name with source unique key, nullable color, timestamps.                                                            |
| `team_favorite_user_rel` | `TeamFavoriteUser` | Composite key over canonical team and canonical user, both `CASCADE`, source reverse index.                                                   |
| `res.users.sale_team_id` | `User.saleTeamId`  | Nullable BigInt FK to `SalesTeam` with source `SET NULL`; added by a new migration, so no prior row value changes.                            |

## Identity and computed relations

Odoo declares `member_ids` on `crm.team` and `crm_team_ids` on `res.users` as
non-stored computed relations. `res.users.crm_team_member_ids` is a separate
non-stored `One2many`, not a computed field; all three read over the single
`crm.team.member` table. They get no second membership identity: canonical
`User` and `SalesTeam` identities are reused through `CrmTeamMember`. The
stored `res.users.sale_team_id` is a separate nullable pointer to the same
canonical `SalesTeam`, computed from membership order in Odoo; the rewrite
stores the value but does not compute it. The original `salesteam-ref.sql`
captured this column but omitted `res_users` from its FK query, so its
`ON DELETE SET NULL` rule was initially only source-code-derived. A later
isolated `utm,sales_team` profile captured the physical FK explicitly in
`packages/pkg-db/docs/evidence/utm-ref-pg17.txt`: `res_users_sale_team_id_fkey FOREIGN KEY (sale_team_id)
REFERENCES crm_team(id) ON DELETE SET NULL`. The prior rewrite schema had no
`sale_team_id` column, so no legacy value could be preserved in it; a future
importer must resolve legacy Odoo IDs and fail closed on ambiguity. Numeric
equality must never be treated as identity.

## Defaults, uniqueness, and deletion

The captured physical schema records `crm_tag_name_uniq` as a named
`UNIQUE (name)` constraint in `pg_constraint`. Migration
`20261128310000_base_sales_team` initially created only a compatible unique
index, which rejected duplicates but differed in catalog semantics and
`ON CONFLICT ON CONSTRAINT` support. Successor migration
`20261128320000_sales_team_tag_unique_constraint` reuses that index to add the
named constraint without rewriting rows; catalog and named-conflict behavior
are asserted in `tests/sales-team-tag-constraint-upgrade.integration.ts`.

The captured physical schema has no SQL `DEFAULT` on `sequence`, `active`, or
`color` for these models, although Odoo declares Python defaults. The rewrite
does not add SQL defaults and does not implement ORM default evaluation;
omitted inserts store SQL NULL. `crm.tag.name` has the source unique key and
duplicate translated names are rejected. Source text explicitly avoids a SQL
unique constraint on memberships because archived duplicate `(team, user)` rows
are valid; the rewrite adds none and stores such duplicates. Source FK delete
rules (`CASCADE`, `SET NULL`) are reproduced and tested. No Odoo write guard,
membership validation, or multi-company rule is enforced.

## Deferred

Not mapped: the mail-thread-derived fields on teams and members, `currency_id`,
`member_company_ids`, `member_warning`, `is_favorite`, `is_membership_multi`,
`dashboard_button_name`, member display fields, and every field introduced by
other installed addons. Not implemented: import, legacy ID resolution, default
team selection, favorites UI, activity/chatter behavior, access control, and
Sales behavior. This is partial storage, not a complete `sales_team` addon.

Migration `20261128310000_base_sales_team` is additive: it adds one nullable
`User` column and four new tables, preserving every prior row, mail activity,
and unresolved paper-format reference. Migration
`20261128320000_sales_team_tag_unique_constraint` adds the named source
constraint from the existing index. Evidence and rollback are covered in
`tests/sales-team-upgrade.integration.ts` and
`tests/sales-team-tag-constraint-upgrade.integration.ts`.

## Modern rewrite (migration `20261128430000_modern_sales_utm`)

Ids are `GENERATED ALWAYS AS IDENTITY`; `created_at` and `updated_at` are `timestamptz(6)`. `SalesTeam.name` and `CrmTag.name` must be JSON objects. `SalesTeam.user_id` gains an index. Details: [the modern schema ledger](../../../docs/diff/modern-schema-rewrite.md#modern-schema-rewrite-sales-team-and-utm-migration-20261128430000_modern_sales_utm).
