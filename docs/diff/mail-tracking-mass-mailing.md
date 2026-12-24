# mail_tracking_mass_mailing

The pure `mail_tracking_mass_mailing` behavior lives in
`packages/addon-mail-tracking-mass-mailing/lib/` and is exported from
`@odoo/addon-mail-tracking-mass-mailing`. ORM wiring, storage, views, mail
sending, the `mail_tracking` and `mass_mailing` dependencies and the
database schema are not ported; see Gaps. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`.

"Verified against source" means the unit tests assert the behavior derived from
the cited source; it is not a differential claim against a running Odoo.

## Scope

`addons/mail_tracking_mass_mailing/models/mail_thread.py` (12 lines),
`models/mail_message.py` (12 lines) and
`wizard/mail_compose_message.py` (12 lines), plus
`views/mail_message_views.xml`. The addon has no Odoo tests.

## Method mapping

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Message-create valid field names | `MailThread._get_message_create_valid_field_names` (`models/mail_thread.py:5-8`) | `addSourceMailingToMessageCreateValidFieldNames` | Ported, verified: returns the base set unioned with {`source_mailing_id`}, without mutating the input. Evidence: `tests/source-mailing.test.ts`. |
| Log valid parameters | `MailThread._get_log_valid_parameters` (`models/mail_thread.py:9-12`) | `addSourceMailingToLogValidParameters` | Ported, verified: returns the base set unioned with {`source_mailing_id`}. Evidence: `tests/source-mailing.test.ts`. |
| `source_mailing_id` field | `MailMessage.source_mailing_id` Many2one to `mailing.mailing` (`models/mail_message.py:6-11`) | `SOURCE_MAILING_FIELD`, `SOURCE_MAILING_TARGET_MODEL` | Out of scope (storage): the field name and target model are exposed as constants; the column, index, ondelete and views stay with the caller. |
| Propagate source mailing id | `MailComposeMessage._prepare_mail_values_static` (`wizard/mail_compose_message.py:8-12`) | `propagateSourceMailingId` | Ported, verified: copies the input values and sets `source_mailing_id` from the composer's `mass_mailing_id` (empty becomes `null`). Evidence: `tests/source-mailing.test.ts`. |
| Message view list/form/search | `views/mail_message_views.xml` | none | Out of scope (views): field insertion after `source_view_id`, optional column, group-by filter. The filter name is exposed as `SOURCE_MAILING_GROUP_FILTER`. |

## Gaps

- `mail_tracking` and `mass_mailing` addons are not ported as dependencies; the caller resolves the mailing record and its id.
- `_get_message_create_valid_field_names` / `_get_log_valid_parameters` base sets come from `mail.thread` / `mail.message` and are not ported here; the helpers accept them as input.
- View inheritance, the `source_view_id` insertion point, and the group-by filter are storage/UI concerns.
- No Odoo tests exist for this addon; behavior is derived from source only.

## Intentional differences

- The helpers return plain sets/objects instead of mutating recordset-derived collections; inputs are not mutated.
- `mass_mailing_id.id` (Odoo record id or `False`) is represented as `number | null`.
