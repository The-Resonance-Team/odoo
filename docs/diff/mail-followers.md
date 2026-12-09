# Mail followers and subscription core

Pure follower and subscription behavior lives in `packages/addon-mail/lib/`
and is exported from `@odoo/addon-mail`. The functions take plain values: no
ORM, no recordset, no database, no translation, no bus and no mail sending.
Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/mail/models/mail_followers.py`,
`mail_thread.py` and `mail_message_subtype.py`).

The storage already exists in `pkg-db` (`MailFollower`,
`MailFollowerSubtype`, see `packages/pkg-db/docs/schema-mail-foundation-map.md`);
storage is not behavior and no read or write service is added here.

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim.

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Follower display name | `MailFollowers._compute_display_name` (`mail_followers.py:44-49`), reading `partner_id.sudo().display_name` | `computeFollowerDisplayName` in `packages/addon-mail/lib/mail-followers.ts` | Verified against source for the partner display name and the empty Char default when no partner name is supplied. Evidence: `tests/mail-followers.test.ts`. Unknown: translated display names and the sudo/multi-company ACL bypass (the caller resolves the name). |
| Subscribe access decision | `message_subscribe` (`mail_thread.py:4880-4904`): empty record set or partners returns True, public user adding itself returns False, read access when adding itself (denied read returns False), write otherwise, `customer_ids = []` when adding itself, active-partner filter only when not adding itself | `decideMessageSubscribe` and `filterActivePartnerIds` in `mail-followers.ts` / `mail-thread-subscribe.ts` | Verified against source for every early return, both access modes, the `customer_ids` value, the "adding current" set equality (two partners is not adding current), and the active filter including a NULL `active`. Evidence: `tests/mail-thread-subscribe.test.ts`, `tests/mail-followers.test.ts`. Unknown: the real `check_access` record rules and the `_is_public` definition (passed in as values); the search order (`res.partner` `_order`) is not significant because the result feeds `set(partner_ids)`, and the port keeps the input order. |
| Subscribe insert plan | `_message_subscribe` (`mail_thread.py:4906-4933`): empty record set returns True; no explicit subtypes calls `_insert_followers` with `subtypes=None, check_existing=True, existing_policy='skip'`; explicit subtypes call it with one subtype list per partner and `existing_policy='replace'` | `planMessageSubscribeFollowerInsert` in `mail-thread-subscribe.ts` | Verified against source: the default path, an empty explicit list behaving as falsy like Python, the per-partner subtype dict, replace, and the customer id passthrough. Evidence: `tests/mail-thread-subscribe.test.ts`. Unknown: the ORM create/write commands executed afterwards. |
| Default subtypes | `mail.message.subtype.default_subtypes` (`mail_message_subtype.py:88-92`) over `_default_subtypes` (`:95-101`): `default = True` and (`res_model` = model or generic), split internal / external | `computeDefaultSubtypes` in `mail-followers.ts` | Verified against source for model and generic rows, the default flag, the internal split and the complement, another model's exclusion, and order preservation. Evidence: `tests/mail-followers.test.ts`. Unknown: the ORM cache keys (`uid`, `su`, model) and the `sequence, id` ordering, which the caller supplies. |
| Customer resolution and default follower subtypes | `_add_default_followers` (`mail_followers.py:439-462`): no partner returns empty; known `customer_ids` are kept; otherwise `partner_share = True`; each partner gets external subtypes if customer, default ones otherwise | `resolveCustomerIds` and `computeDefaultFollowerSubtypes` in `mail-followers.ts` | Verified against source: the given-list short circuit (an empty given list stays empty, unlike NULL), share True vs False vs NULL, the customer/default split and duplicate partner collapse (dict keys). Evidence: `tests/mail-followers.test.ts`. Unknown: the side effect that a default subscription also subscribes the current user in `_message_subscribe` callers (not in this method); translated subtype data. |
| Subscription data filter | `_get_subscription_data` (`mail_followers.py:351-399`): rows of the given `(res_model, res_ids)` documents, restricted to `pids` when given; an empty `pids` list is the `partner_id IS NULL` branch | `matchSubscriptionData` in `mail-followers.ts` | Verified against source for the document match (same `res_id` in another model is a different document), the partner filter, no filter for None, and the empty-list branch matching nothing. Evidence: `tests/mail-followers.test.ts`. Unknown: the SQL itself, the LEFT JOIN aggregation of subtype ids (each row already carries them; PostgreSQL `array_agg` has no ORDER BY, so subtype order is not guaranteed) and `include_pshare`/`include_active` columns (the caller supplies partner data). |
| Follower add/update diff | `_add_followers` (`mail_followers.py:464-524`) and `_insert_followers` (`:405-437`): per document and partner of `set(partner_ids)`, create a missing follower, or under `replace`/`update` link new subtypes and (replace only) unlink old ones; `force` unlinks first; empty documents use the `[0]` placeholder | `computeFollowerDiff` in `mail-thread-subscribe.ts` | Verified against source: new vs existing follower, skip, duplicates, several documents, the placeholder id, replace link+unlink, update link only, an unchanged set writing nothing, force re-creating, and `check_existing` defaulting off. Evidence: `tests/mail-thread-subscribe.test.ts`. Unknown: the actual unlink/create/write commands, the unique constraint enforcement (storage) and the `update` policy's lazily evaluated generator order (the source uses `next()` over a dict; with one follower per (document, partner) it is unique). |
| Unsubscribe rows | `message_unsubscribe` (`mail_thread.py:4935-4951`) searches followers of the records for the partners and unlinks them | `selectFollowersToUnlink` in `mail-thread-subscribe.ts` | Verified against source: model, records and partners all restrict the selection; nothing selected stays empty. Evidence: `tests/mail-thread-subscribe.test.ts`. Unknown: the access checks (:4943-4946, write unless unsubscribing self, then read for non-internal users) and the unlink itself. |

## Out of scope

Notifications, bus, mail sending, the ORM and DML are not ported, per the
slice. The remaining `mail.thread` and `mail.followers` methods are gaps, not
claims of parity: recipient data (`_get_recipient_data`), auto subscription
(`_message_auto_subscribe*`), sibling subscription
(`message_update_siblings_subscription`), the mail-doc-to-followers query,
and the Discuss store methods.
