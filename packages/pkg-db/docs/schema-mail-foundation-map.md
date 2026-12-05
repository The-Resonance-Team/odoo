# Mail foundation storage map

This slice stores a non-tax `mail` foundation. It does not send, deliver,
render, sanitize, notify, authorize, import, or execute anything. Stored bodies,
subjects, headers, Message-Ids, model names, and selection strings are inert.
No endpoint, access rule, attachment serving, follower-derived permission, or
runtime Odoo addon installation is implied by these tables.

## Evidence profile

- Odoo source: `/home/xiro/workspace/odoo-rewrite/odoo-old`, commit
  `67611077d3eee3553491e6e6a8afe5d538dbeb7b`.
- Reference database: a fresh isolated Docker `postgres:17` container,
  server `PostgreSQL 17.12 (Debian 17.12-1.pgdg13+1)`, image digest
  `sha256:97fb53376be3e4fb1a8a61421daa69dcc3bf2fa39bda3259f5245f9a455af1a9`.
  The rewrite target remains PostgreSQL 19; this is evidence only.
- Initialization: `odoo-bin -d odoo_mail_reference --without-demo=True
--no-http --stop-after-init -i mail` with a separate temporary filestore and
  a temporary Python 3.13.1 virtual environment. No external network was used
  for the schema capture and no existing Odoo database, snapshot, or credential
  was touched.
- Installed addons (exact recorded list, 28): `api_doc`, `auth_passkey`,
  `auth_signup`, `auth_totp`, `auth_totp_mail`, `base`, `base_import`,
  `base_import_module`, `base_install_request`, `base_report_wkhtmltox`,
  `base_setup`, `bus`, `google_gmail`, `html_editor`, `iap`, `iap_mail`,
  `mail`, `mail_bot`, `microsoft_outlook`, `mysubscription`,
  `partner_autocomplete`, `phone_validation`, `privacy_lookup`, `rpc`, `sms`,
  `web`, `web_tour`, `web_unsplash`. **This is not a mail-only profile.**
  `portal_discuss` is **not** installed here; it appears only in the separate
  67-addon `packages/pkg-db/docs/odoo-reference-core.md` profile and must not be attributed to
  this capture. Fields such as `has_sms_error` come from installed addons such
  as `sms`, while `call_history_ids` and `channel_id` come from the `mail`
  addon's own `discuss` models; none is mapped here.
- Profile size: 227 base tables and 2,180 base-table columns.
- Sanitized evidence: `mail-reference.sql` and `packages/pkg-db/docs/evidence/mail-reference-pg17.txt` in
  `packages/pkg-db/docs/evidence/`. It contains only addon
  names/versions, registry field metadata, physical column names/types/nullability
  and defaults, constraints, indexes, foreign keys, and aggregate counts. It
  contains no data dump, authentication record, personal data, or credential.

## Mapped storage

| Odoo source                               | Rewrite model            | Mapped fields and constraints                                                                                                                                                                                                                                                                                                   |
| ----------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mail.message.subtype`                    | `MailMessageSubtype`     | Required translated JSONB name, optional translated JSONB description, internal/default/hidden/track-recipients booleans, sequence, relation field, source model, self parent with `SET NULL`, timestamps.                                                                                                                      |
| `mail.message`                            | `MailMessage`            | Subject, inert HTML body, date, required selection-as-string type, optional subtype and self-parent (`SET NULL`), source model discriminator, BigInt polymorphic `res_id`, author partner (`SET NULL`), inbound/from address, internal flag, RFC Message-Id, reply-to, company (`SET NULL`), timestamps, source-shaped indexes. |
| `mail.followers`                          | `MailFollower`           | Required source model, BigInt `res_id`, required canonical partner with `CASCADE`, timestamps, `UNIQUE (res_model, res_id, partner_id)`, source-shaped indexes.                                                                                                                                                                 |
| `mail.mail`                               | `MailMail`               | Required canonical message FK with `CASCADE` (delegation), HTML body, references, headers, notification flag, to/cc strings, state/failure selections, failure reason, auto-delete, scheduled date, timestamps.                                                                                                                 |
| `message_attachment_rel`                  | `MessageAttachment`      | Composite key over canonical message and existing canonical `Attachment`, both `CASCADE`; reverse index.                                                                                                                                                                                                                        |
| `mail_message_res_partner_rel`            | `MailMessageRecipient`   | Composite key over canonical message and canonical `Partner`, both `CASCADE`; reverse index.                                                                                                                                                                                                                                    |
| `mail_message_res_partner_cc_rel`         | `MailMessageRecipientCc` | Same shape as recipients, distinct table.                                                                                                                                                                                                                                                                                       |
| `mail_followers_mail_message_subtype_rel` | `MailFollowerSubtype`    | Composite key over canonical follower and subtype, both `CASCADE`; reverse index.                                                                                                                                                                                                                                               |
| `mail_mail_res_partner_rel`               | `MailMailRecipient`      | Composite key over canonical `MailMail` and canonical partner, both `CASCADE`.                                                                                                                                                                                                                                                  |
| `mail_mail_res_partner_cc_rel`            | `MailMailRecipientCc`    | Same shape as mail recipients, distinct table.                                                                                                                                                                                                                                                                                  |

## Identity and delegation

`mail.message` is the single canonical message identity. Many source addons
extend `mail.message` in place rather than creating a second table, so future
activity, discuss, notification, and business models must reference
`MailMessage` instead of duplicating it. `mail.mail` delegates to that identity
through a required `mailMessageId` FK with the source `CASCADE` semantics; its
own `state` and recipient joins are facets, not a second message. Authors and
recipients reuse the canonical `Partner`; message attachments reuse the
canonical `Attachment` through `MessageAttachment`.

`resId` widens Odoo's physical `int4` to generated-target `BigInt` and is only
meaningful together with `model`. Source values of `0` and SQL `NULL` remain
distinct stored values; the rewrite does not normalize one to the other. A
future importer must resolve `(model, legacy res_id)` to a generated target ID
and **fail closed** on ambiguity. That resolver is not implemented and is not
tested here; no legacy integer is copied as a target identity.

## Physical naming

The rewrite's naming guard requires every camelCase scalar to map to its
mechanical snake_case column. Four source column names are therefore stored
under equivalent rewrite names: subtype `default` becomes `is_default`, and
join-table `res_partner_id`, `mail_followers_id`, `mail_mail_id`, and
`mail_message_subtype_id` become `partner_id`, `follower_id`, `mail_id`, and
`subtype_id`. Index names still carry the captured source names. No row data or
identity is changed by these names.

## Constraints and deletion

The captured profile has primary keys, the follower uniqueness constraint,
foreign keys, and indexes on these tables, but no CHECK constraints; none is
invented. All source `SET NULL` and `CASCADE` delete rules are reproduced on
canonical FKs. Odoo additionally deletes followers and messages by raw `res_model`
string when a model is removed (`mail/models/ir_model.py`); the rewrite has no
runtime model registry, so that behavior is deferred. The message-attachment
join cascades in both directions, but Odoo's `unlink` also removes attachments
whose own polymorphic `(res_model, res_id)` points at the message; that
polymorphic cleanup is deferred.

Selection fields are stored as strings rather than closed Prisma enums because
addons extend Odoo selections. The follower unique index uses PostgreSQL's
default NULL-distinct behavior, so two followers of the same partner and model
may both have `res_id = NULL`, exactly as in the captured schema.

## Notification and activity storage

A second fresh isolated Odoo 20 `mail` profile on Docker PostgreSQL 17.12
captured the physical evidence for `mail_notification`, `mail_activity`,
`mail_activity_type`, `res_role`, and their joins. Its exact installed-addon
list is the same 28 addons recorded above; the sanitized evidence is
`mail-ref2.sql` and `packages/pkg-db/docs/evidence/mail-ref2-pg17.txt` in
`packages/pkg-db/docs/evidence/`. It is not mail-only, and the
`sms`-specific `mail_notification.sms_id_int` and `sms_number` columns are
profile extensions that are deliberately not mapped.

| Odoo source               | Rewrite model              | Mapped storage                                                                                                                                                                                                                                                                                |
| ------------------------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mail.notification`       | `MailNotification`         | Canonical message, optional mail and partner links, author partner, email address, string selection/status/failure values, read flag/date, failure reason, two source CHECK constraints, partial unique index and source-shaped indexes. No log-access columns: source `_log_access = False`. |
| `mail.activity.type`      | `MailActivityType`         | Required translated JSONB name, translated summary/note, sequence, active, delay unit/from (source NOT NULL), extensible selection strings, suggested-next self link (`SET NULL`), default user, default mail role, and preceding-type join.                                                  |
| `mail.activity`           | `MailActivity`             | Canonical `ir.model` link plus an independently stored `res_model` string, widened BigInt `res_id`, activity type (`RESTRICT`), user (`CASCADE`), mail role (`SET NULL`), inert note, summary/phone/feedback, deadline/done dates, source CHECK constraints, and partial indexes.             |
| `res.role`                | `MailRole`                 | Required unique name, active flag, and user membership join. This is **not** the rewrite `Role`, which maps Odoo `res.groups`. Both tables have independent ID sequences and their own FKs; numeric equality never implies identity.                                                          |
| `res_role_res_users_rel`  | `MailRoleUser`             | Composite key over canonical mail role and canonical user, both `CASCADE`.                                                                                                                                                                                                                    |
| `mail_activity_rel`       | `MailActivityTypePrevious` | Composite key over preceding and recommended activity types, both `CASCADE`.                                                                                                                                                                                                                  |
| `activity_attachment_rel` | `ActivityAttachment`       | Composite key over canonical activity and canonical `Attachment`, both `CASCADE`.                                                                                                                                                                                                             |

`MailMessage.mailActivityTypeId` carries Odoo's source-declared
`mail.message.mail_activity_type_id` link with `SET NULL`; existing rows keep
SQL NULL. The source partial index
`mail_message__mail_activity_type_id_index` on `(mail_activity_type_id) WHERE
mail_activity_type_id IS NOT NULL` was omitted by migration
`20261128290000` and is added by the successor migration
`20261128300000_mail_activity_checkpoint_repair`, together with a database
catalog assertion in `tests/mail-activity-repair-upgrade.integration.ts`.
Prisma drift alone would not catch that omission because it compares the
rewrite schema only to the rewrite's own migrations. `res_model_id` and the stored
`res_model` string are both preserved without an invented equality constraint:
a future importer must resolve legacy values and fail closed on ambiguity.
Activity `res_id` keeps source NULL and zero distinct. The two activity checks
and two notification checks are reproduced from source; no other CHECK is
invented. The PostgreSQL-normalized text of the bounce/exception partial-index
predicate is used in the schema so migration drift stays clean.

## SQL defaults versus ORM defaults

The captured PostgreSQL 17 metadata has no SQL `DEFAULT` on
`res_role.active`, `mail_activity_type.active`, or `mail_activity.active`, even
though Odoo's Python fields declare application defaults. Those are different
mechanisms. Migration `20261128290000` had added `DEFAULT true` to all three
rewrite columns; the successor migration `20261128300000` drops those SQL
defaults with `ALTER COLUMN ... DROP DEFAULT` so the physical schema preserves
Odoo's omission/NULL semantics. Omitted inserts now store SQL NULL, explicit
`true`/`false`/`NULL` are preserved, and no existing row value is changed by
the default repair. The application default behavior is **not** implemented in
the rewrite; no ORM default evaluation is claimed.

## Deferred

Not mapped: `mail.poll`, reactions, bookmarks, aliases, guests, mail servers,
mail templates, activity plans and generated-from links, notification SMS
extensions, incoming/outgoing email address lists, computed access flags, and
every field added by other installed addons. Not implemented: rendering or
sanitization of HTML, Message-Id generation, delivery or sending email,
notification delivery, activity scheduling/completion, follower-derived
permissions, access control, import, and behavioral parity. No claim of
Community-wide mail coverage is made.

Migration `20261128280000_base_mail_foundation` is purely additive and leaves
all prior rows, saved filters, defaults, embedded actions, and unresolved
paper-format references unchanged. Migration
`20261128290000_base_mail_notification_activity` adds a nullable activity-type
column to `MailMessage` and seven new tables; it preserves every prior row.
Migration `20261128300000_mail_activity_checkpoint_repair` adds the missing
source partial index and drops the three unjustified SQL defaults without
changing any row. Evidence and rollback behavior are covered in
`tests/mail-foundation-upgrade.integration.ts`,
`tests/mail-notification-activity-upgrade.integration.ts`, and
`tests/mail-activity-repair-upgrade.integration.ts`.

## Modern rewrite (migration `20261128420000_modern_mail`)

Ids are `GENERATED ALWAYS AS IDENTITY`; timestamps are `timestamptz(6)`. CHECKs cover `MailActivityType` delay/decoration/kpi selections, `MailMail.failure_type` and `MailNotification.notification_status`; `state`, `message_type`, `notification_type`, `category` and every `res_model` stay open. Translated JSON columns must be objects or NULL. `Role` and `MailRole` stay separate. Dropped redundant indexes and added FK indexes are listed in [the modern schema ledger](../../../docs/diff/modern-schema-rewrite.md#modern-schema-rewrite-mail-migration-20261128420000_modern_mail).
