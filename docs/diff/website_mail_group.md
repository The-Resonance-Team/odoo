# Website mail group

## Scope

Odoo 20 `website_mail_group` is the auto-installed bridge between
`mail_group` and `website`: it adds a "Go to Website" action on
`mail.group`, exposes a public JSON-RPC endpoint that tells the website
snippet whether the current visitor is a group member, and ships the website
snippet/templates, builder option and mailing-list menus. The Python side is
two small files (`models/mail_group.py`, `controllers/main.py`) plus view,
asset and test wiring.

This slice adds `packages/addon-website-mail-group`: one root entry point,
`packages/addon-website-mail-group/index.ts`, with `lib/` private and tests
that import only the root. The functions take plain values, so the package
declares no workspace dependency even though the manifest depends on
`mail_group` and `website`.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-website-mail-group` sits in tier 4, above `addon-mail` (tier 2) and
the natural tier of `addon-mail-group` (mail_group depends on mail). The
`addon-website` and `addon-mail-group` packages are not present in this
tree's tier list at the pin.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_mail_group/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-website-mail-group` and
unit-tested; it does not mean the HTTP route, ORM calls, token HMAC, access
control, views or frontend around it are ported.

## Method mapping

### `mail.group` (`models/mail_group.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `action_go_to_website` | `mail_group.py:11-17` | `groupPageUrl`, `planGoToWebsiteAction`, `GROUP_PAGE_PREFIX` | **Ported** for the URL/action decision: returns an `ir.actions.act_url` with `target='self'` and `url='/groups/%s' % self.env['ir.http']._slug(self)`. `ensure_one()`, the `ir.http._slug()` name slugification/id encoding, and action dispatch are the caller's (slug is supplied as an input). |

### `/group/is_member` controller (`controllers/main.py`)

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `@http.route('/group/is_member', type='jsonrpc', auth='public', website=True)` | `main.py:11` | `GROUP_IS_MEMBER_ROUTE` | **Ported** for the route path constant. The HTTP/JSON-RPC route, auth and website plumbing are out of scope. |
| `group_id=0`, `int(group_id)`, `browse(...).exists()` | `main.py:12-16` | `normalizeGroupId` (input `groupExists`) | **Partially ported**: `normalizeGroupId` coerces integer/string ids and falls back to 0 for missing/invalid values. The `browse().exists()` ORM query is the caller's; the `groupExists` input carries its result. |
| Token validation (`token != group._generate_group_access_token()`) | `main.py:20-23` | `isGroupIsMemberTokenRejected` | **Ported**: a falsy token skips validation; a truthy non-matching token denies. The HMAC token generation (`mail_group._generate_group_access_token`, `mail_group/models/mail_group.py:604-607`, uses `hmac` with `mail_group-access-token-portal` and the group id) is not ported. |
| `if token: group = group.sudo()` | `main.py:25-26` | `usesSudoForGroupIsMember` | **Ported** for the escalation decision. The actual `sudo()` record switch and its security effect are ORM/runtime concerns. |
| `group.has_access('read')` | `main.py:28-29` | `PlanGroupIsMemberInput.hasReadAccess` | **Out of scope**: access control belongs to the authorization/runtime layer; the caller supplies the result. |
| Logged-in vs public identity selection | `main.py:31-36` | `resolveGroupIsMemberIdentity` | **Ported**: logged-in user overrides email with `email_normalized` and uses `partner_id`; public keeps the request email and `partner_id=None`. The `request.env.user._is_public()` check and user reads are the caller's. |
| `group.sudo()._find_member(email, partner_id)` | `main.py:38` | `PlanGroupIsMemberInput.member` | **Out of scope**: member lookup is `mail_group` model behavior (normalizes email, searches `mail.group.member`, prefers partner match; `mail_group/models/mail_group.py:626-670`). The caller supplies the found member (or null). |
| Response shape `{'is_member': bool(member), 'email': member.email if member else email}` | `main.py:40-42` | `planGroupIsMember` | **Ported**: returns `null` for missing group / invalid token / no read access; otherwise returns the member flag and the member's email (or the resolved lookup email when no member). |

## Frontend, views and tests

| Odoo 20 item | Source | Status |
| --- | --- | --- |
| `views/mail_group_views.xml` "Go to Website" stat button | `views/mail_group_views.xml` | **Out of scope**: view XML / webclient UI. |
| `views/snippets/s_group.xml`, `views/snippets/snippets.xml` | `views/snippets/*` | **Out of scope**: website snippet templates. |
| `views/website_mail_group_menus.xml` mailing-list menus | `views/website_mail_group_menus.xml` | **Out of scope**: website menu XML. |
| `static/src/snippets/s_group/*.js` follow widget patch + edit mode | `static/src/snippets/s_group/mail_group.js`, `mail_group.edit.js` | **Out of scope**: website frontend interaction JS; the backend decision it consumes is ported by `planGroupIsMember`. |
| `static/src/website_builder/*` builder option/plugin | `static/src/website_builder/mail_group_option*.{js,xml}` | **Out of scope**: website builder UI. |
| `tests/test_website_groups_technical_page.py` | `tests/test_website_groups_technical_page.py:1-10` | **Out of scope**: `HttpCase` route smoke test (`/groups` loads). No Python unit test covers the controller decisions or action URL. |

## Explicitly not ported / unknown

- `ir.http._slug()` slug format for mail.group records (depends on name
  slugification and ir.http). The URL builder accepts the slug as input.
- `mail_group._generate_group_access_token()` HMAC value (depends on database
  secret/uuid). The port models the equality decision only.
- `mail.group` access control (`has_access('read')`, portal/public rules) and
  the sudo escalation's security effect.
- `mail_group._find_member()` / `_find_members()` email normalization and
  member selection (mail_group addon behavior, not present as a package here).
- The `/groups` website page, mail group portal routes, and mail
  subscribe/unsubscribe/confirmation flows owned by `mail_group` (not this
  addon).
- Frontend snippet JS/XML and website builder integration.

## Evidence

- `packages/addon-website-mail-group/index.ts` — root entry point.
- `packages/addon-website-mail-group/lib/group-website.ts` — group page URL
  and `ir.actions.act_url` action.
- `packages/addon-website-mail-group/lib/is-member.ts` — token rejection,
  sudo escalation, identity resolution and the `group_is_member` response
  decision.
- `packages/addon-website-mail-group/tests/group-website.test.ts` — URL/action
  values transcribed from `mail_group.py:11-17`.
- `packages/addon-website-mail-group/tests/is-member.test.ts` — controller
  decisions transcribed from `main.py:11-42` (no Odoo Python unit test
  exists for this controller).
