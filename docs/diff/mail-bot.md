# Mail bot

## Scope

Odoo 20 `mail_bot` adds OdooBot to Discuss: an onboarding state machine on
`res.users`, the `mail.bot` abstract model that answers in chat channels, two
`discuss.channel` hooks and one controller context update. This slice ports its
pure behavior to `packages/addon-mail-bot`: one root entry point,
`packages/addon-mail-bot/index.ts`, with `lib/` private. Tests import only that
root file.

The addon has **no `tests/` directory** in the pinned checkout, so there were no
Odoo test expectations to port; every status below comes from reading the
source and is asserted by the package's own tests.

References are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/mail_bot/`); line numbers are that checkout's. The
Python surface is 415 lines including `__init__.py` files.

No addon is imported: the port is plain values and needs no lower-tier addon,
so `addon-mail-bot` sits in **tier 1** of `.dependency-cruiser.cjs` (Odoo's
`depends: ['mail']` is a runtime model dependency, not an import here).

"Ported" means the pure decision is in `addon-mail-bot` and unit-tested; it
does not mean the ORM wiring, SQL, access rules, DML or posting around it is
ported.

## Method mapping

### `mail.bot` (`models/mail_bot.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_apply_logic` | `14-38` | `planBotReply`, `normalizeBotBody`, `BOT_MESSAGE_POST`, `BOT_PARTNER_XMLID` | **Ported**, verified for the bot-author guard, the non-comment guard, the command bypass, the empty-message default, body normalization and the posting values. `channel.ensure_one()` and the `message_post` loop are the caller's. |
| `_get_style_dict` | `40-55` | `getStyleDict`, `ODOOBOT_STYLE`, `renderAnswerTemplate` | **Ported**, verified for every fragment, a fresh dict per call and `%(name)s` interpolation (repeated keys, no placeholders, unknown key). |
| `_get_answer` | `57-195` | `planBotAnswer` | **Ported** for the channel gate and the whole branch order: onboarding emoji, ping, attachment, canned responses, command help, command repeat, start the tour, love and swear easter eggs, help message, per-state repeats and the random fallback. Each branch is verified. `nextState`, `failed`, `createCannedResponse` and `removeCannedResponses` express Odoo's writes and canned-response DML; applying them is the caller's. |
| `_body_contains_emoji` | `197-328` | `bodyContainsEmoji` | **Ported**, verified for representative range and single-list emoji, non-emoji text, half-open range boundaries, astral code points and ZWJ sequences. |
| `_is_help_requested` | `330-334` | `isHelpRequested` | **Ported**, verified for `help`, `?`, a failed previous answer and none. Odoo checks the source token and `_('help')`; only the English msgid is ported, so the translated token is the caller's. |

### `res.users` (`models/res_users.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `odoobot_state` selection | `11-21` | `ODOOBOT_STATE_SELECTION` | **Ported**, verified for Odoo's order and English labels. |
| `odoobot_failed` field | `22` | none | **Gap**: schema boolean. It is an input (`failed`) and a plan output, never stored here. |
| `_on_webclient_bootstrap` | `24-27` | `shouldInitOdoobot` | **Ported** for the decision (internal user and state unset or `not_initialized`), verified for each state and for a portal user. `_is_internal` and the `super()` chain are the caller's. |
| `_init_odoobot` | `29-46` | `planOdoobotInit`, `buildOdoobotWelcomeMessage`, `INITIAL_ODOOBOT_STATE` | **Ported** for the chat participants, the escaped welcome body and the next state, verified. Channel creation, posting and the sudo write are the caller's. |

### `discuss.channel` (`models/discuss_channel.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `execute_command_help` | `9-11` | `planBotReply` with `command: 'help'` | **Ported** as the command input, verified through the `onboarding_command` branch. The `super()` call and the post are the caller's. |
| `_message_post_after_hook` | `13-15` | `planBotReply` | **Ported** as the message input; the hook wiring and `super()` return are the caller's. |

### Controller, data, views and assets

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `ThreadController.mail_message_post` | `controllers/thread.py:7-12` | `BotAnswerInput.cannedResponseIds` | **Gap**: controller and request context. The pure decision (a truthy `canned_response_ids` reaches the bot logic) is the input, verified through the canned-response branch. |
| `base.user_root` state | `data/mailbot_data.xml:4-6` | `ROOT_ODOOBOT_STATE` | **Gap**: data record. Its value is exported and tested. |
| `res.users` form view | `views/res_users_views.xml:4-17` | none | **Gap**: QWeb/XML view (`odoobot_state` after `notification_type`, groups, readonly, invisible). |
| SCSS asset | `static/src/scss/odoobot_style.scss`, `__manifest__.py:15-19` | none | **Out of scope**: asset and styling. |

## Verified versus unknown

**Verified** by `packages/addon-mail-bot/tests/` (60 tests across seven files):
body normalization and the `_apply_logic` guards, all onboarding branches and
their state transitions, the canned-response create and removal plans, the
command help flow, start-the-tour matching, the love and swear easter eggs, the
help fallback, every per-state repeat, the random fallback index, emoji
detection and its boundaries, the style dict and interpolation, the
`odoobot_state` selection, the bootstrap decision, the welcome message and init
plan, and the root-user default.

**Unknown**: exact translated strings in every language, the real
`random.choice` distribution, markupsafe's behavior for exotic inputs beyond
the ported escape, Python `str.strip()` whitespace characters that JavaScript
`trim` does not strip, ORM compute/store/search wiring, access rules, multi-record
`ensure_one` behavior, the controller request lifecycle, and how Discuss renders
the posted HTML.

## Intentional differences

- Odoo returns `False` for no answer and mutates the user and posts messages;
  the port returns `{ answers: [] }` and describes the writes and DML in the
  plan (`nextState`, `failed`, `createCannedResponse`, `removeCannedResponses`).
- `random.choice` becomes a deterministic index from a `random` value in
  `[0, 1)`; the distribution is not part of the port.
- The canned-response unlink plan carries `{ userId, source }`, not an Odoo
  domain; the caller builds `[('create_uid', '=', ...), ('source', '=', ...)]`.
- `shouldInitOdoobot` treats a null or undefined state as Odoo's `False`.
- Messages are English msgids rendered with the style dict; Odoo translates
  first. `_('fuck')`, `_('i love you')`, `_('love')`, `_('start the tour')` and
  `_('help')` are matched in English only.
- `bodyContainsEmoji` checks each body code point against the transcribed list;
  Odoo builds every listed `chr()` and tests membership. Both are equivalent
  for valid strings.
- The welcome message is a plain string with markupsafe escaping applied;
  Odoo returns `Markup`. Marking it safe and sanitizing it is the caller's.

## Gaps

1. ORM and DML: chat channel creation, `message_post`, sudo writes of
   `odoobot_state`/`odoobot_failed`, and `mail.canned.response` create, search
   and unlink.
2. Access rules, record rules and groups for `res.users`, `discuss.channel`
   and `mail.canned.response`.
3. `_on_webclient_bootstrap`'s `super()` chain and the implementation of
   `_is_internal`.
4. The `ThreadController.mail_message_post` override and the HTTP request
   context; only the resulting `canned_response_ids` input is expressed.
5. The `res.users` form view, the `mailbot_data.xml` record write and the
   manifest/asset declarations.
6. Translations of every message and token, including the `_()` calls that
   make the matching locale-dependent.
7. `Markup` safety and sanitization of the answers before posting.
8. The `message_post` subtype (`mail.mt_comment`), silent flag and author are
   exported as values, but the posting itself is not executed.
9. Message and channel facts (`message.partner_ids`, `attachment_ids`,
   `channel_member_ids`, `channel_type`, context) must be resolved by the
   caller; no ORM search or recordset is built here.
10. Odoo's own test coverage: `addons/mail_bot/tests` does not exist in the
    pinned checkout, so no Odoo test expectation was available or ported.

## Evidence

`odoo-old/addons/mail_bot/models/mail_bot.py`,
`odoo-old/addons/mail_bot/models/res_users.py`,
`odoo-old/addons/mail_bot/models/discuss_channel.py`,
`odoo-old/addons/mail_bot/controllers/thread.py`,
`odoo-old/addons/mail_bot/data/mailbot_data.xml`,
`odoo-old/addons/mail_bot/views/res_users_views.xml`, and the tests under
`packages/addon-mail-bot/tests/`.