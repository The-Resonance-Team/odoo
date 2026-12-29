# Mail group

## Scope

Odoo 20 `mail_group` manages mailing lists: a `mail.group` record owns an
alias, members, moderated messages and per-email moderation rules, and the
portal lets visitors subscribe, unsubscribe and read threads. The Python side
is four model files, one transient reject wizard and a portal controller; the
frontend is two public interactions. The manifest depends on `mail` and
`portal`.

The rewrite's storage already exists in
`packages/pkg-db/prisma/models/mail_group/mail_group.prisma` (`MailGroup`,
`MailGroupMember`, `MailGroupMessage`, `MailGroupModeration`,
`MailGroupModerator`, plus `MailAlias`). Storage is not behavior. This slice
adds the pure behavior in `packages/addon-mail-group`: one root entry point,
`packages/addon-mail-group/index.ts`, with `lib/` private. Tests import only
that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-mail-group` sits in tier 3, above `addon-mail` (tier 2), matching the
`mail_group` manifest dependency on `mail`. `portal` has no package. The
package imports no addon today because every port takes plain values; the
tier keeps the Odoo layering for later imports.

Out of scope: views, data files, security, static assets and CSS, i18n, the
mail gateway, HTTP controllers and routes, QWeb templates, assets, and
ORM/DML.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/mail_group/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure body is in `addon-mail-group` and unit-tested; it
does not mean the ORM wiring, searches, writes or translations around it are
ported. `Ported, verified` means a test in `packages/addon-mail-group/tests/`
asserts the behavior.

## Method mapping

### `mail.group` (`models/mail_group.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_name`, `_description`, `_inherit`, `_order` | `27-38` | none | **Out of scope**: model registration, the `mail.alias.mixin` inheritance and record ordering. |
| `default_get` | `40-45` | `planAliasContactDefault` | **Ported, verified**: fills a requested, empty `alias_contact` from the access mode. `group.test.ts`; no Odoo test covers it. |
| `active`, `name`, `description`, `image_128`, `is_closed` | `47-51` | none | **Storage only**: columns in `MailGroup`; `is_closed` feeds `shouldBounceClosedGroup`. Translations and the image stay with the caller. |
| message fields and counters | `53-56` | `MAIL_GROUP_MESSAGE_COUNT_FIELDS`, `groupMessageCounts` | **Ported, verified** for the three counter computes (`messages.test.ts`); the One2many relation is storage only. |
| member fields | `58-61` | `computeIsMember`, `findMembers` | **Ported, verified** for the `is_member` decision (`group.test.ts`); `member_count` and `member_partner_ids` are relation computes, a Gap. |
| moderation fields | `63-76` | `computeIsModerator`, `validateGroup` | **Ported, verified** for the moderator flag and the two message constraints (`group.test.ts`); `moderator_ids` is the `MailGroupModerator` relation. |
| `access_mode`, `access_group_id` | `78-84` | `ACCESS_MODES`, `aliasContactForAccessMode`, `validateGroup` | **Ported, verified**: the selection labels and the groups-privacy check (`group.test.ts`); the relation is storage. |
| `can_manage_group` | `86` | `computeCanManageGroup` | **Ported, verified** (`group.test.ts`). |
| `_compute_mail_group_message_last_month_count` | `88-104` | `groupMessageCounts` | **Ported, verified**: accepted messages since the month date (`messages.test.ts`). The `read_group` and `datetime.today()` are the caller. |
| `_compute_mail_group_message_count` | `106-122` | `groupMessageCounts` | **Ported, verified** (`messages.test.ts`). |
| `_compute_mail_group_message_moderation_count` | `124-137` | `groupMessageCounts` | **Ported, verified** (`messages.test.ts`). |
| `_compute_member_count` | `139-142` | none | **Gap**: the length of a One2many relation. |
| `_compute_is_member` | `144-158` | `computeIsMember` | **Ported, verified**: the public user is never a member and member groups are flagged (`group.test.ts`). The sudo search is the caller. |
| `_compute_member_partner_ids` | `160-163` | none | **Gap**: a relational mapping of member partners. |
| `_search_member_partner_ids` | `165-172` | none | **Gap**: an ORM search domain over `member_ids`. |
| `_compute_is_moderator` | `174-178` | `computeIsModerator` | **Ported, verified** (`group.test.ts`). |
| `_compute_moderation_rule_count` | `180-183` | none | **Gap**: the length of a One2many relation. |
| `_compute_can_manage_group` | `185-190` | `computeCanManageGroup` | **Ported, verified** (`group.test.ts`). |
| `_onchange_access_mode` | `192-197` | `aliasContactForAccessMode` | **Ported, verified** (`group.test.ts`). |
| `_onchange_moderation` | `199-204` | `moderatorIdsAfterModerationChange` | **Ported, verified** (`group.test.ts`). |
| `_check_moderator_email` | `206-209` | `validateGroup` | **Ported, verified**: Odoo case `test_constraint_valid_email` (`tests/test_mail_group.py:31-43`), asserted in `group.test.ts`. |
| `_check_moderation_notify` | `211-214` | `validateGroup` | **Ported, verified** (`group.test.ts`); no Odoo test. |
| `_check_moderation_guidelines` | `216-219` | `validateGroup` | **Ported, verified** (`group.test.ts`); no Odoo test. |
| `_check_moderator_existence` | `221-224` | `validateGroup` | **Ported, verified** (`group.test.ts`); no Odoo test. |
| `_check_access_mode` | `226-229` | `validateGroup` | **Ported, verified** (`group.test.ts`); no Odoo test. |
| `_alias_get_creation_values` | `231-237` | none | **Gap**: alias create values, `literal_eval` of `alias_defaults`, `ir.model` lookup and the force-thread id. |
| `action_close`, `action_open` | `239-247` | none | **Gap**: flag writes. |
| `_alias_get_error` | `251-268` | `checkAliasSenderAccess` | **Ported, verified**: both privacy errors and the public pass (`group.test.ts`). Odoo cases `test_find_group_user_for_alias` and `test_find_member_for_alias` exercise it through the ORM (`tests/test_mail_group.py:45-82, 136-155`); the searches that decide access are the caller. |
| `message_new` | `270-273` | none | **Out of scope**: mail gateway hook. |
| `message_update` | `275-278` | none | **Out of scope**: mail gateway hook. |
| `message_post` | `280-369` | `moderationDecision`, `planMailMessageCreate`, `cleanEmailBody` | **Ported, verified** for the moderation branch and the message-value plan (`messages.test.ts`, `mailing.test.ts`); the Odoo moderation flow tests cover the branches through the ORM (`tests/test_mail_group_moderation.py:157-460`). Body sanitizing, `reply_to`/`message_id` generation, attachment processing and the message create are a Gap. |
| `action_send_guidelines` | `371-408` | `guidelineSendError`, `selectGuidelineMembers` | **Ported, verified**: the four guards in order and the banned-member filter (`members.test.ts`). Odoo cases `test_moderation_send_guidelines` and `..._on_new_member` (`tests/test_mail_group_moderation.py:462-505`); the template send is a Gap. |
| `_notify_members` | `410-486` | `planMailingBatches`, `memberEmailMap`, `mailingHeaders`, `footerTemplateValues` | **Ported, verified** for the recipient batches, the author skip, and the header/footer values (`mailing.test.ts`). Odoo cases `test_batch_send`, `test_email_not_sent_to_author` (`tests/test_mail_group_message.py:14-46, 88-102`) and `test_mail_mail_headers` (`tests/test_mail_group_mailing.py:17-44`). The footer QWeb render, `append_content_to_html` and `mail.mail` create are a Gap. |
| `_cron_notify_moderators` | `488-491` | none | **Gap**: search of moderated groups plus notify. |
| `_notify_moderators` | `493-522` | none | **Gap**: pending-groups `read_group`, QWeb body, `message_notify` per moderator. |
| `_clean_email_body` | `524-534` | `cleanEmailBody` | **Ported, verified**: Odoo case `test_clean_email_body` (`tests/test_mail_group.py:17-23`), asserted in `mailing.test.ts`. Odoo re-serializes through lxml; the port edits the string. |
| `_routing_check_route` | `536-554` | `shouldBounceClosedGroup` | **Ported, verified** for the closed-group decision (`group.test.ts`); the bounce email and QWeb template are a Gap. |
| `action_join` | `556-563` | `planJoinGroup` | **Ported** for the join plan (`members.test.ts`); the access check, logging and guideline send are a Gap. |
| `action_leave` | `565-570` | `planLeaveGroup` | **Ported** for the leave plan (`members.test.ts`); the access check and logging are a Gap. |
| `_join_group` | `572-600` | `planJoinGroup` | **Ported, verified**: partner email forcing, the missing-partner error, update versus create and the guidelines flag (`members.test.ts`). Odoo case `test_join_group` (`tests/test_mail_group.py:157-190`) exercises the writes; the port asserts the plan. |
| `_leave_group` | `602-619` | `planLeaveGroup` | **Ported, verified**: all-members removal by normalized email and the best-member fallback (`members.test.ts`). |
| `_send_subscribe_confirmation_email` | `621-639` | `subscriptionConfirmUrl` | **Ported** for the confirmation URL (`mailing.test.ts`); template send and logging are a Gap. |
| `_send_unsubscribe_confirmation_email` | `641-659` | `subscriptionConfirmUrl` | **Ported** for the confirmation URL (`mailing.test.ts`); template send and logging are a Gap. |
| `_generate_action_url` | `661-677` | `subscriptionConfirmUrl` | **Ported, verified** (`mailing.test.ts`); `get_base_url` is an input. |
| `_generate_action_token` | `679-690` | `prepareActionToken` | **Ported, verified** for the action and email validation (`mailing.test.ts`); the HMAC signature over `(id, email, action)` is a Gap (needs the environment secret). |
| `_generate_email_access_token` | `692-698` | none | **Gap**: HMAC over `(group id, email)`. |
| `_generate_group_access_token` | `700-703` | none | **Gap**: HMAC over the group id. |
| `_get_email_unsubscribe_url` | `705-713` | `unsubscribeOneclickUrl` | **Ported, verified** (`mailing.test.ts`); the token is the caller. |
| `_find_member` | `715-720` | `findMember` | **Ported, verified**: Odoo case `test_find_member` (`tests/test_mail_group.py:84-134`), asserted in `members.test.ts`. |
| `_find_members` | `722-775` | `findMembers` | **Ported, verified**: same Odoo case, including the per-group result. The SQL search and order are emulated over candidate rows. |

### `mail.group.member` (`models/mail_group_member.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_name`, `_description`, `_rec_name` | `12-16` | none | **Out of scope**: model registration. |
| `email` | `18` | `computeMemberEmail` | **Ported, verified** (`members.test.ts`). The stored write is the caller. |
| `email_normalized` | `19-21` | `computeEmailNormalized` | **Ported, verified** (`members.test.ts`). |
| `mail_group_id`, `partner_id` | `22-23` | none | **Storage only**: relations in `MailGroupMember`. |
| `_unique_partner` | `25-28` | `MEMBER_UNIQUE_PARTNER_MESSAGE` | **Storage only**: the unique index exists in `pkg-db`; the English message is kept as a constant. |
| `_compute_email` | `30-36` | `computeMemberEmail` | **Ported, verified** (`members.test.ts`). |
| `_compute_email_normalized` | `38-41` | `computeEmailNormalized` | **Ported, verified** (`members.test.ts`). |

### `mail.group.message` (`models/mail_group_message.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_name`, `_description`, `_rec_name`, `_order`, `_primary_email` | `16-26` | none | **Out of scope**: model registration and ordering. |
| related mail fields | `31-36` | `computeEmailFromNormalized` | **Storage only** for the related fields; `email_from_normalized` is the normalized sender. |
| group and thread relations | `38-45` | none | **Storage only**: relations in `MailGroupMessage`. |
| `author_moderation` | `47-48` | `AUTHOR_MODERATION_SELECTION`, `computeAuthorModeration` | **Ported, verified** for the selection and the compute (`moderation.test.ts`). |
| `is_group_moderated` | `49` | none | **Storage only**: related boolean. |
| `moderation_status` | `50-55` | `MODERATION_STATUS_SELECTION`, `MODERATION_STATUS_DEFAULT` | **Ported, verified** for the selection and default (`moderation.test.ts`); the column is storage. |
| `moderator_id`, `create_date` | `56-57` | none | **Storage only**; `create_date` feeds `groupMessageCounts`. |
| `_compute_email_from_normalized` | `59-62` | `computeEmailFromNormalized` | **Ported, verified** (`messages.test.ts`). |
| `_compute_author_moderation` | `64-76` | `computeAuthorModeration` | **Ported, verified** (`moderation.test.ts`). The rule search is the caller. |
| `_constrains_mail_message_id` | `78-87` | `checkGroupMessageLink` | **Ported, verified** (`messages.test.ts`). |
| `create` | `89-103` | `planMailMessageCreate` | **Ported, verified** for the value extraction (`messages.test.ts`); the two creates are the caller. |
| `copy_data` | `105-113` | none | **Gap**: copies the linked mail.message through the ORM. |
| `action_moderate_accept` | `115-127` | `moderationWriteValues`, `planMailingBatches` | **Ported, verified** for the write values (`moderation.test.ts`) and the member notification plan (`mailing.test.ts`); the write and send are a Gap. |
| `action_moderate_reject_with_comment` | `130-134` | `rejectEmailRecipients`, `moderationWriteValues` | **Ported, verified** for the recipients and write values (`moderation.test.ts`). Odoo case `test_moderation_flow_reject` (`tests/test_mail_group_moderation.py:375-410`); the body and send are a Gap. |
| `action_moderate_reject` | `136-141` | `moderationWriteValues` | **Ported, verified** (`moderation.test.ts`). |
| `action_moderate_allow` | `143-148` | `planModerationRules`, `pendingSameAuthorSameGroup` | **Ported, verified** (`moderation.test.ts`); Odoo case `test_moderation_flow_allow` (`tests/test_mail_group_moderation.py:241-330`). The writes are the caller. |
| `action_moderate_ban` | `150-155` | `planModerationRules`, `pendingSameAuthorSameGroup` | **Ported, verified** (`moderation.test.ts`); Odoo case `test_moderation_flow_ban` (`tests/test_mail_group_moderation.py:332-373`). |
| `action_moderate_ban_with_comment` | `157-165` | `planModerationRules`, `pendingSameAuthorSameGroup`, `rejectEmailRecipients` | **Ported, verified** for the plan pieces (`moderation.test.ts`); the body and send are a Gap. |
| `_get_pending_same_author_same_group` | `167-177` | `pendingSameAuthorSameGroup` | **Ported, verified** (`moderation.test.ts`). The search is emulated over candidates. |
| `_create_moderation_rule` | `179-214` | `planModerationRules` | **Ported, verified**: Odoo case `test_moderation_rule_api` (`tests/test_mail_group_moderation.py:45-108`), asserted in `moderation.test.ts`. The cross-group suppression quirk is kept and tested. |
| `_assert_moderable` | `216-231` | `assertModerable` | **Ported, verified** (`moderation.test.ts`). |
| `_moderate_send_reject_email` | `233-250` | `rejectEmailRecipients` | **Ported, verified** for the recipient selection (`moderation.test.ts`); the comment/body HTML and the send are a Gap. |

### `mail.group.moderation` (`models/mail_group_moderation.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `email`, `status`, `mail_group_id` | `13-17` | `MODERATION_RULE_STATUS_SELECTION`, `MODERATION_RULE_DEFAULT_STATUS` | **Ported, verified** for the selection and default (`moderation.test.ts`); columns are storage. |
| `_mail_group_email_uniq` | `19-22` | none | **Storage only**: the unique index exists in `pkg-db`. |
| `create` | `24-31` | `normalizeModerationEmail` | **Ported, verified**: Odoo case `test_moderation_rule_email_normalize` (`tests/test_mail_group_moderation.py:110-121`), asserted in `moderation.test.ts`. The create is the caller. |
| `write` | `33-37` | `normalizeModerationEmail` | **Ported, verified** (`moderation.test.ts`); same case. |

### Reject wizard (`wizard/mail_group_message_reject.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| wizard fields | `11-17` | `rejectWizardSendEmail` | **Ported, verified** for the `send_email` compute (`moderation.test.ts`); the transient model and views are out of scope. |
| `_compute_subject` | `19-22` | `rejectWizardSubject` | **Ported, verified** (`moderation.test.ts`). |
| `_compute_send_email` | `24-27` | `rejectWizardSendEmail`, `isHtmlEmpty` | **Ported, verified**: the `tools.is_html_empty` cases (`moderation.test.ts`). |
| `action_send_mail` | `29-43` | `planRejectWizardAction` | **Ported, verified**: the four action/email combinations (`moderation.test.ts`). The message writes are a Gap. |

### Portal controller (`controllers/portal.py`)

Every method is HTTP/rendering or an ORM search; none has a pure helper in the
package, matching the task's controller rule.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| class constants | `19-21` | none | **Out of scope**: paging constants. |
| `_get_website_domain` | `23-26` | none | **Gap**: search domain. |
| `_get_archives` | `28-62` | none | **Gap**: `read_group` on `create_date:month`, babel labels, month interval and thread count. |
| `groups_index` | `64-106` | none | **Out of scope**: HTTP route and rendering; calls `_find_members`. |
| `group_view_messages` | `108-146` | none | **Out of scope**: HTTP route, pager and rendering. |
| `group_view_message` | `148-183` | none | **Out of scope**: HTTP route and rendering. |
| `group_message_get_replies` | `185-218` | none | **Out of scope**: JSON-RPC route and rendering. |
| `group_unsubscribe_oneclick` | `220-241` | `unsubscribeOneclickUrl` | **Out of scope** as a route; the URL it consumes is built by `unsubscribeOneclickUrl` (`mailing.test.ts`). Token comparison and the member removal are a Gap. |
| `group_subscribe` | `243-275` | `subscriptionAction` | **Out of scope** as a route; the subscribe/unsubscribe choice is ported (`mailing.test.ts`). |
| `group_unsubscribe` | `277-308` | `subscriptionAction` | **Out of scope** as a route; same choice. |
| `_group_subscription_get_group` | `310-343` | none | **Gap**: token check, access check and member lookup. |
| `group_subscribe_confirm` | `345-359` | `subscriptionConfirmUrl` | **Out of scope** as a route; the URL is ported (`mailing.test.ts`). The partner search and join are a Gap. |
| `group_unsubscribe_confirm` | `361-373` | `subscriptionConfirmUrl` | **Out of scope** as a route; the leave is a Gap. |
| `_group_subscription_confirm_get_group` | `375-385` | `prepareActionToken` | **Ported** for the action/email validation (`mailing.test.ts`); the token comparison is a Gap. |
| `_generate_attachments_access_token` | `387-390` | none | **Gap**: recursive attachment token generation. |

### Frontend interactions (`static/src/interactions/`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `MailGroup.onToggleSubscribeClick` action choice | `mail_group.js:55` | `subscriptionAction` | **Ported, verified** (`mailing.test.ts`). |
| `MailGroup.onToggleSubscribeClick` counter | `mail_group.js:65-66` | `nextMembersCount` | **Ported, verified** (`mailing.test.ts`). |
| rest of `MailGroup` | `mail_group.js:7-100` | none | **Gap**: DOM, RPC, registry and translated alerts; browser services stay with the caller. |
| `MailGroupMessage` | `mail_group_message.js:6-67` | none | **Gap**: DOM interactions, RPC and insertion logic. |
| CSS and assets | `static/src/css/`, manifest assets | none | **Out of scope**: presentation. |

### Data, views, security, i18n

`data/`, `views/`, `security/`, `i18n/` and the demo data are **Out of scope**:
records, templates, groups, access rules, menus and translations. The storage
they configure already exists in `pkg-db`.

## Verified versus unknown

**Verified** by `packages/addon-mail-group/tests/` (90 tests across six files):
email normalization and splitting (`email.test.ts`); alias defaults and
onchanges, all five constraints, member/moderator/manage computes, both alias
access errors and the closed-group routing decision (`group.test.ts`); the
member email computes, the full `test_find_member` priority scenario, join and
leave plans, guideline guards and banned filter (`members.test.ts`); the rule
email normalization, author moderation, pending-same-author selection, the
`test_moderation_rule_api` plan including the cross-group quirk, moderable
messages, moderation write values, reject recipients and every reject-wizard
decision (`moderation.test.ts`); member email dedupe, the 42-member batch
split, author skip, SMTP headers, footer values, one-click and confirmation
URLs, interaction helpers and footer cleaning (`mailing.test.ts`); sender
normalization, message link checks, the mail.message create plan, the
moderation branch and the three counters (`messages.test.ts`). Expected
values are transcribed from the Odoo source or asserted by the cited Odoo
tests; no differential run against a live Odoo is included.

**Unknown**: the ORM compute/store/`depends` wiring and its recompute
triggers; SQL search semantics (collation, NULLS ordering, `in` operators)
emulated over candidate rows; access rights and `sudo`; the mail gateway,
alias creation and routing; QWeb rendering, translations and the final
English messages in a non-English database; HMAC signing and the environment
secret; HTTP routes, pager, archives and portal rendering; the lxml
re-serialization of cleaned email bodies; PostgreSQL date/timezone
comparison behind the counters; and everything listed as out of scope.

## Gaps

- **Storage-backed models**: the four models, their relations, constraints and
  views are not ported. `pkg-db` holds the tables; this package holds only
  decisions. In particular the relation computes (`member_count`,
  `member_partner_ids`, `moderation_rule_count`), the `member_ids` search and
  the `mail.message` copy are Gaps.
- **Mail gateway and alias**: `message_new`, `message_update`,
  `_alias_get_creation_values`, `_routing_check_route`'s bounce email and the
  closed-group template.
- **Mail sending**: QWeb footer rendering, `append_content_to_html`, mail
  layouts, `mail.mail` creation, `message_notify`, the moderators reminders
  and every template send (`guidelines`, subscribe and unsubscribe
  confirmations).
- **Message posting**: body sanitizing, reply-to and message-id generation,
  attachment processing, the actual `mail.message` and `mail.group.message`
  creates, and the copy.
- **Tokens**: the HMAC signatures (`_generate_action_token`,
  `_generate_email_access_token`, `_generate_group_access_token`), which need
  the environment secret; only the action/email validation and URL shapes are
  ported.
- **Controllers**: all portal routes, pager, archives, attachment tokens and
  the subscription/member lookups behind them.
- **Frontend**: the two interactions beyond the two pure helpers, and all
  assets, CSS and translations.
- **Access control**: record rules, groups and the `check_access` behavior
  the Odoo tests exercise.

## Intentional differences

- Odoo's `False` is `false` in the port; recordsets become arrays, maps or
  plans, and record ids are plain numbers.
- Errors are returned instead of raised: constraint messages come back as an
  array, moderation and subscription errors as `{error}`, and the unlink or
  moderable messages as a string or `null`.
- `planModerationRules` creates rules in message order; Odoo iterates a Python
  set, so its create order is unspecified. The same set of rules results.
- `cleanEmailBody` edits the HTML string; Odoo parses and re-serializes it with
  lxml, which normalizes malformed markup.
- `groupMessageCounts` compares parsed instants; Odoo compares database
  timestamps in the user timezone.
- `findMembers` emulates the SQL order over candidate rows instead of querying.