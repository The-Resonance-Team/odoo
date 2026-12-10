# Mail thread message posting core

Pure `mail.thread` behavior lives in `packages/addon-mail/lib/` and is
exported from `@odoo/addon-mail`. The functions take plain values: no ORM,
recordset, database, translation, bus or mail sending. Odoo references are to
the pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/mail/models/mail_thread.py` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a
running Odoo.

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Message author resolution | `_message_compute_author` (`:3135-3157`), reached from `mail.message.default_get` | `computeMessageAuthor` in `lib/author.ts`, already exported (see [Mail message](mail-message.md)) | **Ported** for the resolution branch: a missing (`None`) author comes from the email's partner when an email is given, otherwise from the current user's partner (which also fills the email); a missing email becomes the author partner's formatted email. Odoo `False` is kept distinct from `None`. Evidence: `tests/author.test.ts`, 8 tests. Gap: the partner-by-email search and `email_formatted` are injected as plain data. |
| Tracking body assembly | `_message_compute_body_with_trackings` (`:3159-3172`) over `append_content_to_html` (`odoo/tools/mail.py:739-790`) | `computeMessageBodyWithTrackings` in `lib/mail-thread.ts` | **Ported** for the assembly: tracking values are reversed before rendering (the DB reads them by id DESC, most important last), the rendered HTML is stripped, and it is appended after the body with `plaintext=False, add_line_breaks=False` (insert before `</body>` then `</html>`, envelope tags of the content removed, body tags lowercased). Evidence: `tests/mail-thread.test.ts`, 7 tests, whose expected values were produced by executing the copied `append_content_to_html` body on python3. Gaps: the QWeb `mail.mail_tracking_template` rendering is injected by the caller; the plaintext/preserve branches of `append_content_to_html` are not ported. |
| Real author | `_message_compute_real_author` (`:3174-3186`) | `computeMessageRealAuthor` in `lib/mail-thread.ts` | **Ported**: an active current user is the real author; an inactive user falls back to the message author only when that author is active and not the root (OdooBot) partner; otherwise the partner is empty. Evidence: `tests/mail-thread.test.ts`, 5 tests. Gap: the current user's active flag, partner and the root partner id are caller-supplied values. |
| Parent resolution | `_message_compute_parent_id` (`:3188-3211`) | `computeMessageParentId` in `lib/mail-thread.ts` | **Ported** for the decision: a given parent that matches the thread is kept; otherwise, on a flat thread (`_mail_flat_thread = True` at `:145`), the newest comment or email wins, then the newest message by `date` falling back to `create_date`, then the highest id. Evidence: `tests/mail-thread.test.ts`, 7 tests. Gaps: the two searches, their SQL order and the 200-message limit are the caller's; dates are compared as Odoo's fixed-format datetime strings, which orders like Python datetimes. |
| Message subject | `_message_compute_subject` (`:3213-3221`) | `computeMessageSubject` in `lib/mail-thread.ts` | **Ported**: `textwrap.shorten(display_name or '', width=100, placeholder='...')`, reusing `lib/textwrap.ts` with a placeholder parameter. Evidence: `tests/mail-thread.test.ts`, 5 tests, expected values from python3.12.13. Gap: `display_name` is computed by the ORM and passed in. |
| Posting recipient split | `message_post` (`:2367-2369`) | `splitDirectRecipients` in `lib/message-posting.ts` | **Ported**: a partner in both "To" and "Cc" stays in "To" only; `all_partner_ids` is the concatenation, duplicates kept as in the source. Evidence: `tests/message-posting.test.ts`, 2 tests. Gap: the input type validation (`:2354-2366`) is RPC plumbing and not ported. |
| Subtype selection | `message_post` (`:2389-2392`) | `selectMessageSubtype` in `lib/message-posting.ts` | **Ported**: a given `subtype_xmlid` overrides `subtype_id`; a falsey result falls back to `mail.mt_note`. Evidence: `tests/message-posting.test.ts`, 4 tests. Gap: the `ir.model.data` xmlid resolution is the caller's. |
| Author subscription | `message_post` (`:2451-2460`) | `decideAuthorSubscription` in `lib/message-posting.ts` | **Ported** for the decision: a manual post (skip context absent, message type not notification-like) of the comment subtype subscribes the real author unless it is a share (external) partner. Evidence: `tests/message-posting.test.ts`, 6 tests. Gap: the `_message_subscribe` write is not ported. |
| Notification recipient selection | `_notify_get_recipients` (`:4297-4427`) | `computeNotifyRecipients` in `lib/message-posting.ts` | **Ported** for the decision after `_get_recipient_data` returns rows: no row and no additional email means nobody; the real author is skipped unless `notify_author` or a mentioned author is a direct recipient; inactive partners and already-emailed addresses are skipped; Cc partners are flagged; additional outgoing emails become customer recipients; `skip_existing` drops partners that already have a notification. Evidence: `tests/message-posting.test.ts`, 10 tests. Gaps: the `_get_recipient_data` SQL (`mail_followers.py:91-349`), email parsing/normalization and the `mail.notification` search are the caller's; the port keeps the given row order. |
| Extra notification recipients | `_notify_get_recipients_for_extra_notifications` (`:4601-4620`) | `computeNotifyRecipientsForExtraNotifications` in `lib/message-posting.ts` | **Ported**: active partners with an id; comments notify everyone but the author; notification, user-notification, email and tracking also exclude recipients outside the inbox unless the subtype is the important-notification one; other types notify nobody. Returns a set like the source. Evidence: `tests/message-posting.test.ts`, 5 tests. Gap: the push/bus delivery itself is out of scope. |
| Notify recipient groups | `_notify_get_recipients_groups` (`:4429-4507`), `_notify_get_recipients_groups_fillup` (`:4508-4542`), `_notify_get_recipients_classify` (`:4543-4600`) | None | **Gap**, not in this slice: the classification is pure but drives email rendering (action links, buttons, titles) rather than who is notified. |
| Notification dispatch | `_notify_thread` (`:3485-3542`), `_notify_thread_by_inbox` (`:3543-3608`), `_notify_thread_by_email` (`:3609-3776`), `_notify_get_classified_recipients_iterator` (`:3777-3878`), `_notify_thread_by_web_push` (`:4140-4160`), `_notify_cancel_by_type_generic` (`:3443-3471`) | None | **Out of scope**: creating notifications, mail sending, bus/websocket and push (ticket). |
| Message creation and hooks | `_message_create` (`:3223-3261`), `_get_message_create_valid_field_names` (`:3262-3297`), `_get_message_create_ignore_field_names` (`:3298-3303`), `_message_post_after_hook` (`:2466-2476`), `_message_mail_after_hook` (`:2477-2482`), `_process_attachments_for_post` (`:2483-2622`) | None | **Out of scope**: the ORM create/write of messages, attachment handling and the poll side effects (ticket). |
| Posting validation | `message_post` argument checks (`:2325-2335`): a real thread record, no `user_notification`, tracking values only for the tracking type | None | **Gap**: pure validation, but the raise/error contract is not part of this slice. |
| `message_notify` | `message_notify` (`:2830-2966`) | None | **Out of scope** for this slice: it reuses the ported author, subtype and body helpers but performs ORM creation and notifications. |
| Pinning | `set_message_pin` (`:3103-3134`) | None | **Out of scope**: ORM search/write, SQL and bus. |

## Unknowns

- No runtime differential against Odoo was run: expected values come from the
  pinned source and from executing the copied Odoo helper bodies (or
  `textwrap.shorten`) with python3.12.13.
- `_get_recipient_data` is SQL: the port trusts the rows it is given, including
  the `res_id` expansion, the implied-group closure and the user preference
  (internal user first) that the source query computes.
- `email_split_and_normalize` and `email_normalize_all` are not ported; the
  caller supplies parsed outgoing emails and normalized incoming addresses.
- The QWeb tracking template rendering is not ported; the port fixes only the
  order in which the values are handed to the renderer.
- `append_content_to_html`'s plaintext and preserve branches are not ported,
  only the `plaintext=False` call used by `_message_compute_body_with_trackings`.
- Odoo `datetime` objects are compared as fixed-format datetime strings
  (`YYYY-MM-DD HH:MM:SS`); a different format would not order correctly.
- The recipient row's `active` flag can be SQL NULL: the source only skips
  `is False`, so a NULL row is kept, and the port matches that.
