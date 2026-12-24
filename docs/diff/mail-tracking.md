# Mail tracking behavior

Pure `mail_tracking` behavior lives in `packages/addon-mail-tracking/lib/` and
is exported from `@odoo/addon-mail-tracking`. The functions take plain values:
no ORM, recordset, database, bus or translation. Odoo references are to the
pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/mail_tracking/...` unless stated otherwise).

"Ported, verified" means the listed unit tests assert the behavior derived from
the cited source; it is not a differential claim against a running Odoo.

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `mail.tracking.value._filter_has_field_access` | `mail_tracking_value.py:29-44` | `hasTrackingFieldAccess` (`lib/tracking-value-access.ts`) | **Ported, verified**: an unlinked tracking is accessible only when `env.is_system()`; a linked one follows `has_field_access(field, 'read')`, and a field that no longer exists is false even for a system user. The recordset filter and env lookups stay in the caller. Evidence: `tests/tracking-value-access.test.ts` (4 tests). |
| `mail.tracking.value._filter_free_field_access` | `mail_tracking_value.py:46-56` | `hasTrackingFreeFieldAccess` (`lib/tracking-value-access.ts`) | **Ported, verified**: true only for a tracking linked to an existing field whose `groups` is falsey (no access group). Evidence: `tests/tracking-value-access.test.ts` (3 tests). |
| `mail.tracking.value` field declarations, `_order`, `_rec_name` | `mail_tracking_value.py:4-27` | None | **Out of scope**: ORM field plumbing and storage; `pkg-db` owns the schema. The access CSV and the views are storage/UI as well. |
| `mail.message.copy_data` | `mail_message.py:33-43` | `planMessageCopyTracking` (`lib/message-tracking.ts`) | **Ported, verified** for the pure per-record part: when `default['message_type']` is present and is not `tracking` (a null/`None` value included) and the message has tracking values, the UserError message is returned; tracking values are always planned as `[0, 0, vals]` copy commands. `super().copy_data`, the recordset zip and the writes stay in the caller. Evidence: `tests/message-tracking.test.ts` (5 tests). |
| `mail.message.create` | `mail_message.py:45-52` | `planMessageCreate` (`lib/message-tracking.ts`) | **Ported, verified** for popping `tracking_value_ids` from every values dict and keeping them in order for `_create_tracking_data`. The message create stays in the caller. Evidence: `tests/message-tracking.test.ts` (3 tests). |
| `mail.message._create_tracking_data` | `mail_message.py:54-70` | `planTrackingData` (`lib/message-tracking.ts`) | **Ported, verified**: `[0, _, vals]` commands (only length 3 and operation 0 are checked, as in Odoo) become creates with the display-only keys removed and `mail_message_id` set; other commands are grouped into one write per message; creates keep message then command order. The sudo create and writes stay in the caller. Evidence: `tests/message-tracking.test.ts` (7 tests). |
| `mail.message._filter_empty` | `mail_message.py:72-78` | `filterEmptyMessagesWithoutTracking` (`lib/message-tracking.ts`) | **Ported, verified**: keeps the messages that `@odoo/addon-mail` `isEmptyMessage` marks empty unless they carry tracking values. The search and recordset subtraction stay in the caller. Evidence: `tests/message-tracking.test.ts` (3 tests). |
| `mail.message` field declarations (`source_template_id`, `source_view_id`, `tracking_value_ids`) | `mail_message.py:16-31` | None | **Out of scope**: storage and ORM field plumbing; indexes, the `technical_usage` domain and the group restriction stay in the schema/views. |
| `mail.thread._get_message_create_valid_field_names` | `mail_thread.py:12-17` | `getMessageCreateValidFieldNames` (`lib/thread-tracking.ts`) | **Ported, verified**: the base names plus `source_template_id`, `source_view_id` and `tracking_value_ids`. Evidence: `tests/thread-tracking.test.ts` (3 tests). |
| `mail.thread._get_log_valid_parameters` | `mail_thread.py:19-23` | `getLogValidParameters` (`lib/thread-tracking.ts`) | **Ported, verified**: the base parameters plus `source_template_id` and `source_view_id`. Evidence: `tests/thread-tracking.test.ts` (1 test). |
| `mail.thread._get_message_parameters_updated_for_rendering` | `mail_thread.py:25-43` | `computeMessageRenderParameters` (`lib/thread-tracking.ts`) | **Ported, verified**: a template source sets `kwargs['template_id']`, a view source sets `kwargs['source_view_id']` and warns when `technical_usage != 'mail_post_source'`; `render_values` passes through. The base `mail.thread` method is the identity (`mail_thread.py:3304-3309`). QWeb rendering and source resolution stay in the caller. Evidence: `tests/thread-tracking.test.ts` (7 tests). |
| `mail.thread._check_can_update_message_content` | `mail_thread.py:45-51` | `checkCanUpdateMessageContent` (`lib/thread-tracking.ts`) | **Ported, verified** for the tracking-values check: the UserError message when the message set has tracking values, null otherwise. The base check on `message_type` stays with `@odoo/addon-mail`. Evidence: `tests/thread-tracking.test.ts` (2 tests). |
| `mail.thread._message_create` | `mail_thread.py:53-58` | `planMessageCreateTracking` (`lib/thread-tracking.ts`) | **Ported, verified**: `tracking_values` becomes `tracking_value_ids` as `[0, 0, vals]` commands; the original key is kept and later ignored by `_get_message_create_ignore_field_names`. The base filtering and create stay in the caller. Evidence: `tests/thread-tracking.test.ts` (3 tests). |
| `ir.model.fields._unlink_tracking` | `ir_model_fields.py:11-35` | `planFieldUnlinkTracking` (`lib/field-unlink-tracking.ts`) | **Ported, verified**: for tracked fields being unlinked, groups the matching tracking values by field in first-seen order, skips a model already deleted from env, and plans one `field_info` write per group with `desc`, `name`, `sequence` (`fields_get(...).get(name, {}).get('tracking_sequence', 100)`, a present null kept) and `type`. The search, concat and write stay in the caller. Evidence: `tests/field-unlink-tracking.test.ts` (7 tests). |
| `mail.compose.message._prepare_mail_values_static` | `wizard/mail_compose_message.py:13-18` | `computeComposeMailStaticValues` (`lib/mail-compose-message.ts`) | **Ported, verified**: propagates `template_id.id` and `source_view_id.id` (an empty recordset's False kept as null). The composer and super values stay in the caller. Evidence: `tests/mail-compose-message.test.ts` (2 tests). |
| `mail.compose.message.source_view_id` field | `wizard/mail_compose_message.py:8-11` | None | **Out of scope**: storage and ORM field plumbing. |

## Gaps

- Odoo's own `tests/test_mail_tracking.py` is ORM-heavy.
  `test_mail_tracking_values_creation` asserts the tracking values generated by
  a write (the `mail` tracking mixin, not this addon's own logic) with field
  value conversions for boolean, date, datetime, float, monetary and selection
  fields; only the `[0, 0, vals]` command shape is this addon's and is covered by
  `planTrackingData`. `test_message_copy` exercises recordset copies; its pure
  expectations are covered by `planMessageCopyTracking` (refused type change,
  duplicated tracking commands).
- `_filter_has_field_access` and `_filter_free_field_access` need the model
  fields and access checks. The caller supplies `fieldExists`, `canReadField`,
  `hasGroups` and `isSystem`; the port does not resolve models or groups.
- `_create_tracking_data` writes with sudo and `copy_data` copies and writes
  through the ORM; the port only plans, and the caller decides access and DML.
- `_filter_empty` is an override on a recordset produced by `_get_empty_domain`;
  the port applies the tracking subtraction to supplied message values and does
  not rebuild that domain.
- `_unlink_tracking` depends on registry membership (`model in env`) and
  `fields_get`; both are injected as plain data. The model/field lookup by id
  and the `ir.model.fields.tracking` filter are the caller's search.
- `computeMessageRenderParameters` does not render QWeb, resolve `source_ref`
  or translate the warning.
- Views, menus, the security CSV, i18n translations, the manifest and any
  assets are out of scope: no JavaScript ships in this addon.

## Unknowns

- No runtime differential against Odoo was run; expected values come from the
  pinned source.
- Odoo `False`/`None` distinctions are modeled explicitly where they change a
  decision (`message_type` key presence versus a null value, a missing versus a
  present null `tracking_sequence`) and otherwise collapsed to `null`.
- `field.groups` is reduced to a boolean `hasGroups`; an empty string would be
  falsey in Odoo, which the boolean cannot distinguish from a real group.