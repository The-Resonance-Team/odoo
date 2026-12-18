# Mail message behavior

Pure `mail.message` behavior lives in `packages/addon-mail/lib/` and is
exported from `@odoo/addon-mail`. The functions take plain values: no ORM,
recordset, database, bus or translation. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/mail/models/mail_message.py` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo.

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Preview compute | `_compute_preview` (`:326-334`), `tools.mail.html_to_inner_content` (`odoo/tools/mail.py:597-611`), `tools.mail.is_html_empty` (`:532-547`), `textwrap.shorten` | `computePreview` in `lib/preview.ts`, with `lib/html.ts` and `lib/textwrap.ts` | **Ported**: the body becomes inner content (block tags and newlines to spaces, remaining tags removed, space runs collapsed, `\xa0` to space, entities unescaped, stripped) and is shortened to 190 columns with ` [...]`. The docstring says 100 but the code uses 190. Evidence: `tests/preview.test.ts`, 17 tests, whose expected values were produced by executing the pinned Odoo helper bodies and `textwrap.shorten(inner, 190)` on python3.12.13; local randomized differentials (300 text cases against `textwrap.shorten`, 400 HTML cases against the copied helper bodies avoiding semicolon-less entities) matched exactly. Gaps: `html_sanitize` is not run for non-Markup input (the `body` Html field is sanitized on write and read as Markup, so the preview path never sanitizes); the full HTML5 named-entity table is not ported (common entities only); `textwrap` chunk splitting uses JavaScript's ASCII `\w` where CPython's is Unicode-aware. |
| Author flag compute | `_compute_is_current_user_or_guest_author` (`:372-383`) | `computeIsCurrentUserOrGuestAuthor` in `lib/author.ts` | **Ported**: true when the user is not public and the message author partner is the user's partner, or when the author guest is the context guest. Evidence: `tests/author.test.ts`, 6 tests. Gap: `env.user` and the context guest are caller-supplied ids. |
| Author resolution | `default_get` (`:163-174`) and `mail.thread._message_compute_author` (`mail_thread.py:3135-3157`) | `computeMessageAuthor` in `lib/author.ts` | **Ported** for the resolution branch: a missing (`None`) author comes from the email's partner when an email is given, otherwise from the current user's partner (which also fills the email); a missing email becomes the author partner's formatted email. Odoo `False` is kept distinct from `None`. Evidence: `tests/author.test.ts`, 8 tests. Gap: the partner-by-email search and `email_formatted` are injected as plain data; the other `default_get` defaults and the missing-field gating are ORM plumbing. |
| Notification recipient computes | `_compute_needaction` (`:385-393`), `_compute_has_error` (`:402-407`) | `computeNeedaction`, `computeHasError` in `lib/notification.ts` | **Ported** for one message's notifications: needaction is an unread notification for the current partner; has_error is a bounce or exception status. Evidence: `tests/notification.test.ts`, 10 tests. Gap: the `mail.notification` search is the caller's; `notified_partner_ids` stays a relational field. |
| Tracking values domain | `_get_tracking_values_domain` (`:1072-1103`) | `computeTrackingValuesDomain` in `lib/tracking-values.ts` | **Ported** as a logical tree: an OR of ilike conditions on the eight character, text, datetime and field-name fields; for a truthy numeric term, AND float ranges within `1e-9` and, for integral terms, integer equalities on the truncated value. Python truthiness is kept: `0.0` adds nothing, `NaN` and infinities do. Evidence: `tests/tracking-values.test.ts`, 11 tests. Gaps: the result is a semantic tree, not Odoo's prefix-notated `Domain`; `int(numeric_term)` beyond `2**53` keeps double precision; Unicode digits accepted by Python `float()` are not parsed. |
| Empty-message helpers | `_filter_empty` (`:1513-1517`), `_get_empty_domain` (`:1519-1530`) | `isEmptyMessage` in `lib/message-construction.ts` | **Ported**: no attachment, no ended or started poll, no subtype description, a body that is `False`/`''` or the edited marker span (SQL `=like` keeps `%` as a wildcard), and an HTML-empty body. Because the domain runs first, a whitespace-only or formatting-only body is *not* empty. Evidence: `tests/message-construction.test.ts`, 7 tests. Gap: `'=' False` on char is modeled as NULL or empty string (from `fields.py`'s `falsy_value` handling), not verified on a running database. |
| Thread helper | `_is_thread_message` (`:1558-1563`) | `isThreadMessage` in `lib/message-construction.ts` | **Ported**: a model other than `mail.thread` and a truthy res_id; an empty message falls back to the thread's model and first id. Evidence: `tests/message-construction.test.ts`, 5 tests. |
| Message id helper | `_get_message_id` (`:1546-1556`) | `computeMessageIdToken` in `lib/message-construction.ts` | **Ported** for the token decision: `reply_to` when `reply_to_force_new is True`, `<res_id>-<model>` for a thread message, `private` otherwise. Evidence: `tests/message-construction.test.ts`, 4 tests. Gaps: `generate_tracking_message_id` (random, time, hostname) is not deterministic and stays with the caller; Odoo formats the `values` dict for the thread token (a `KeyError` when model/res_id came only from defaults) while the port formats the resolved values. |
| Linked messages compute | `_compute_linked_message_ids` (`:334-360`) | `extractLinkedMessageIds` in `lib/linked-messages.ts` | **Ported** for the body extraction: for a non-HTML-empty body, the `data-oe-id` of every `a` element whose `class` contains `o_message_redirect` and whose `data-oe-model` is `mail.message`, in document order, `int()`-parsed with `ValueError`/`TypeError` suppressed (whitespace, sign and digit underscores accepted, duplicates kept). Attribute values are entity-decoded first. Evidence: `tests/linked-messages.test.ts`, 14 tests. Gaps: the readable-message filter, the linked-message search and the access filter are ORM and stay with the caller; the HTML scanner is not a full parser (no tree building, implied tags or full HTML5 entity table), so malformed markup may differ; Unicode decimal digits accepted by Python `int()` are not parsed. |
| Bookmarked compute and search | `_compute_is_bookmarked` (`:416-427`), `_search_is_bookmarked` (`:429-433`) | `computeIsBookmarked` in `lib/message-flags.ts` | **Ported** for the compute: bookmarked when the current user's partner is in `bookmarked_partner_ids` (read with `active_test=False`) and that partner is active. Evidence: `tests/message-flags.test.ts`, 4 tests. Gap: `_search_is_bookmarked` is an ORM search domain. |
| Poll compute | `_compute_has_poll` (`:435-440`) | `computeHasPoll` in `lib/message-flags.ts` | **Ported**: `has_poll` is the truthiness of `started_poll_ids or ended_poll_ids`, which Odoo assigns as recordsets to a boolean field. Evidence: `tests/message-flags.test.ts`, 4 tests. |
| Field declarations | Fields and indexes (`:176-323`), `_valid_field_parameter` (`:159-160`), `default_get` defaults other than author/email (`:163-174`) | None | **Out of scope**: storage and ORM field plumbing; `pkg-db` owns the schema. |
| Search and access | `exists_in_cache` (`:44-63`), `_find_allowed_doc_ids` (`:66-124`), `_search` (`:443-483`), `_compute_res_access` (`:485-497`), `_search_res_access` (`:499-577`), `_get_search_domain_share` (`:579-582`), `_filter_accessible_from_query` (`:584-757`), `_make_access_error_message` (`:759-771`), `_get_with_access` (`:773-795`), `_search_needaction` (`:394-400`), `_search_has_error` (`:409-414`) | None | **Out of scope**: fetch/search SQL, access rules and ORM search (ticket: fetch/search SQL). |
| CRUD and DML | `create` (`:797-884`), `write` (`:886-900`), `unlink` (`:902-923`), `export_data` (`:925-933`) | None | **Out of scope**: ORM/DML (ticket). The pure pieces of `create` are covered above by the message-id and author helpers. |
| Actions and discuss state | `action_open_document` (`:935-949`), `mark_all_as_read` (`:951-973`), `set_message_done` (`:975-993`), `mark_as_unread` (`:995-1010`) | None | **Out of scope**: ORM writes and bus notifications. |
| Message fetch | `_message_fetch` (`:1012-1070`) | None | **Out of scope**: fetch/search SQL (ticket names `:1012`). |
| Reactions | `_message_reaction` (`:1105-1133`) | None | **Out of scope**: reactions (ticket names `:1105`). |
| Bus and websocket | `_bus_send_reaction_group` (`:1135-1137`), `_notify_message_notification_update` (`:1476-1504`), `_bus_channels` (`:1506-1508`) | None | **Out of scope**: websocket/bus (ticket). |
| Store payloads | `_store_reaction_group_fields` (`:1139-1207`), `_store_message_fields` (`:1209-1417`), `_store_message_link_previews_fields` (`:1419-1430`), `_store_author_dynamic_fields` (`:1432-1434`), `_store_partner_name_dynamic_fields` (`:1435-1436`), `_store_attachment_dynamic_fields` (`:1438-1440`), `_store_linked_messages_fields` (`:1442-1456`), `_store_extra_fields` (`:1458-1459`), `_store_notification_fields` (`:1461-1474`) | None | **Out of scope**: websocket store payloads, attachment bytes and bus (ticket). |
| Reply-to helper | `_get_reply_to` (`:1532-1544`) | None | **Out of scope**: ORM lookups and `_notify_get_reply_to` of the related records; only the message-id token is pure and ported. |
| ORM record name, invalidation and lookup | `_compute_record_name` (`:362-370`), `_invalidate_documents` (`:1565-1579`), `_records_by_model_name` (`:1581-1593`), `_record_by_message` (`:1595-1603`) | None | **Out of scope**: ORM recordset lookups, `display_name` reads and cache invalidation. |

## Unknowns

- No runtime differential against Odoo was run: expected values come from the
  pinned source and from executing the copied Odoo helper bodies with
  python3.12.13.
- `html_sanitize` is not ported; the port assumes the body is already
  sanitized, as it is when read from the `mail.message.body` Html field.
- The full HTML5 named-entity table and semicolon-less character references of
  `html.unescape` are not ported; unknown entities stay verbatim. A 400-case
  randomized differential against the copied Odoo helper bodies matched
  exactly once semicolon-less references such as `&amp` were removed from the
  generated inputs; those references are the known gap.
- `textwrap` chunking differs from CPython only for hyphen or em-dash splitting
  next to non-ASCII letters, where CPython `\w` is Unicode-aware.
- `int(numeric_term)` for magnitudes above `2**53` cannot be represented exactly
  in a JavaScript number; the port keeps the double.
- Odoo `float(search_term)` accepts Unicode digits; the port's parser does not.
- The linked-message body extraction scans tags instead of using lxml's HTML
  parser: tree-building rules, malformed markup and the full HTML5 entity
  table may differ, and Unicode digits accepted by Python `int()` are not
  parsed.
- Whether the pinned `_notify_get_reply_to` behavior can be ported purely is
  unknown; it is out of scope here.