# Website mail

## Scope

Odoo 20 `website_mail` is the auto-installed bridge between `website` and
`mail`: it loads mail's frontend translations on the website, flags the
publisher warranty message as a website installation and provides the
follow/unfollow widget used on website pages. The Python side is three files
(`models/ir_http.py`, `models/update.py`, `controllers/main.py`); the rest is
the follow template, the follow interaction and a stylesheet. The addon ships
no tests at the pin.

This slice adds `packages/addon-website-mail`: one root entry point,
`packages/addon-website-mail/index.ts`, with `lib/` private and tests that
import only the root. The functions take plain values, so the package declares
no workspace dependency even though the manifest depends on `website` and
`mail`.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-website-mail` sits in tier 5, above `addon-mail` (tier 2) and
`addon-website` (tier 4, not present in this tree).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_mail/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure body is in `addon-website-mail` and unit-tested; it
does not mean the HTTP route, the ORM calls, the mail writes or the frontend
around it are ported.

## Method mapping

### `ir.http` (`models/ir_http.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_translation_frontend_modules_name` | `9-12` | `computeFrontendTranslationModules` | **Ported**: `mods + ['mail']`, appended without deduplication (a `mail` already in the chain appears twice). The translation cache and the super chain are the caller's. |

### `publisher_warranty.contract` (`models/update.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_message` | `10-14` | `computePublisherWarrantyMessage` | **Ported** for the dict extension `msg['website'] = True`. The base `_get_message` (user and app counts, config parameters, the HTTP report; `addons/mail/models/update.py:24-77`) is not ported, and neither is the report that consumes the flag. |

### Follow widget routes (`controllers/main.py`)

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `@http.route('/website_mail/follow', type='jsonrpc', auth='public', website=True)` | `10-11` | none | **Out of scope**: the HTTP route, authentication and JSON-RPC plumbing. |
| `res_id = int(id)` | `22` | none | **Out of scope**: JSON parameter coercion. |
| `is_follower = message_is_follower == 'on'` | `23` | `parseFollowerState` | **Ported**: only the exact string `'on'` is a follower. |
| record browse, `exists()` and `return False` | `24-26` | `computeFollowResult` | **Ported** for the answer decision: a missing record answers `false`. The browse and existence query are the caller's. |
| `record.check_access('read')` | `28` | none | **Out of scope**: access rules belong to the authorization layer (ADR 0016). |
| user/public partner branch | `31-32`, `41-42` | `selectFollowPartner` | **Ported**: a logged-in user follows as their own partner, a public visitor as the partner found from the submitted email. |
| recaptcha `try`/`except` | `35-40` | `computeNoCreate` | **Ported** for the decision: a failed verification sets `no_create = True`, a passed one `False`. The verification call itself is out of scope. |
| `thread_record` selection | `41` | `selectPartnerFinder` | **Ported**: the record when its model defines `_partner_find_from_emails_single`, `mail.thread` otherwise. |
| `_partner_find_from_emails_single([email], no_create=...)` | `42` | none | **Out of scope**: ORM partner lookup. `addon-mail` does not port the method; only its use inside `mail.message` author resolution is documented there. |
| `request.session['partner_id'] = partner_id` | `44-46` | `shouldStorePartnerInSession` | **Ported** for the decision (only when subscribing); the session write is the caller's. |
| `self._subscribe_partner(record, partner_id, not is_follower)` | `48`, `51-57` | `shouldSubscribe` | **Ported** for the decision: subscribe exactly when the visitor was not following. `message_subscribe`/`message_unsubscribe` writes are out of scope. |
| return `not is_follower` | `49` | `computeFollowResult` | **Ported**: the post-toggle state, `false` for an unsubscribe as well as for a missing record. |
| `@http.route('/website_mail/is_follower', ...)` | `59` | none | **Out of scope**: the HTTP route and JSON-RPC plumbing. |
| `public_user = self.env.website.user_id` | `75` | input `isPublicUser` | The caller compares the request user with the website public user. |
| `_get_user_partner` | `76`, `93-99` | `resolveUserPartner` | **Ported**: logged-in user partner, else the session partner, else none. A falsy session id is Odoo's empty recordset, so none. The sudo browse is the caller's. |
| `defaultdict` loop and `_read_group` | `77-86` | `collectFollowerResIds` | **Ported** for the domain and the result shape: per model, the res_ids followed by the partner, every requested model present with an empty list when nothing matched, and an empty result with no partner. The SQL, the sudo and the grouping are the caller's. |
| return `[{'is_user': ...}, res]` | `88-91` | `computeFollowerInfo` | **Ported**: `is_user` is the request user not being the public user, `email` is the effective partner address or `""`. JSON serialization of the `defaultdict` is the caller's. |

### Frontend and data

| Odoo 20 item | Source | Status |
| --- | --- | --- |
| follow template | `views/website_mail_templates.xml:3-30` | **Out of scope**: QWeb presentation and the DOM data attributes. |
| follow interaction | `static/src/interactions/follow.js` | **Out of scope**: frontend JS. Its DOM decisions (`toggleSubscription` :59-60, `updateSubscriptionDOM` :71-86) belong to the webclient. |
| stylesheet | `static/src/css/website_mail.scss` | **Out of scope**: presentation. |
| translations | `i18n/` | **Out of scope**: i18n. |
| manifest | `__manifest__.py` | **Out of scope**: dependencies are represented by the tier order; views and assets are presentation. |
| module wiring | `__init__.py`, `models/__init__.py`, `controllers/__init__.py` | **Out of scope**: import wiring. |

## Unknown

- No Odoo test ships with the addon at the pin, and no differential run was
  made; expected values are transcribed from the source only.
- The base publisher warranty message shape: its model is not ported, so the
  effect of `website: True` on the report is not established here.
- `_partner_find_from_emails_single` semantics (email normalization,
  `no_create`, access) are not established here because the method is not
  ported.
- The `_read_group` row order: the follow interaction only tests membership
  (`includes`), so the port preserves the given row order without relying on
  it.
- Recaptcha/Turnstile verification: external services, not established.

## Intentional differences

- `computePublisherWarrantyMessage` returns a new object instead of mutating
  the base message in place; the resulting dict is the same.
- `res.partner.email` is modelled as a string (the rewrite Char), empty when
  unset, where Odoo's unset Char is `False`; the follow interaction treats
  both as empty (`email || ""`).
- `computeFollowResult` returns a boolean for both Odoo's missing-record
  `False` and an unsubscribe; Odoo cannot distinguish them either.

## Evidence

- Source: `odoo-old/addons/website_mail/models/ir_http.py`,
  `models/update.py`, `controllers/main.py`,
  `views/website_mail_templates.xml`,
  `static/src/interactions/follow.js`.
- Tests: `packages/addon-website-mail/tests/ir-http.test.ts`,
  `publisher-warranty.test.ts`, `follow.test.ts`, `is-follower.test.ts`.
- `bun test` in the package: 35 pass, 0 fail across 4 files.
- `bun check` in the package: no type errors in 9 files.
