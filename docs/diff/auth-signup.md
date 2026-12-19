# Auth signup

## Scope

Odoo 20 `auth_signup` is the signup and password-reset addon: it generates and
verifies the signup/reset tokens, prepares the values of the signup form and of
the invited partner, validates the two public forms, and decides when a reset
mail is sent. It depends on `base_setup`, `mail` and `web`.

The rewrite adds `packages/addon-auth-signup`: one root entry point,
`packages/addon-auth-signup/index.ts`, with `lib/` private. Tests import only
that root file. `.dependency-cruiser.cjs` declares `addon-auth-signup` in tier 3,
above `addon-mail` (tier 2), matching the Odoo manifest's mail dependency even
though the ported pure code imports no other addon.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/auth_signup/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure body is in `addon-auth-signup` and unit-tested; it does
not mean the ORM wiring, views, data, controllers or DML around it are ported.
ORM writes, mail sending, HTTP routes and session handling are out of scope.

## Method mapping

### `res.partner` (`models/res_partner.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `SignupError` | `12-13` | `SignupFailure` | **Ported** as the `signup-error` failure kind, next to the `user-error` one `signup`/`_signup_create_user` also raise. Messages are returned, not thrown. |
| `random_token` | `15-18` | `randomSignupToken` | **Ported**: 20 characters from the 62-character alphabet. Odoo uses `SystemRandom`; the default index source is node's cryptographic `randomInt`, injectable for tests. |
| `now` | `20-21` | none | **Out of scope**: unused helper. |
| `signup_type` field | `26-27` | none | **Out of scope**: storage. |
| `_get_signup_url` | `29-38` | none | **Out of scope**: access checks and URL action; the reset link access checks of `res.users.get_reset_password_link` are ported separately. |
| `_get_signup_url_for_action` | `40-87` | none | **Out of scope**: HTTP URL and query building. |
| `action_signup_prepare` | `89-91` | none | **Out of scope**: ORM write wrapper. |
| `signup_get_auth_param` | `93-110` | `getSignupAuthParam` | **Ported** for the decisions: in the b2c scope a partner without user gets a freshly prepared signup token, else a partner with a user gets its first login, else nothing. The access guard, `sudo`, `signup_prepare` write and token config reads are the caller's. |
| `signup_cancel` | `112-113` | none | **Out of scope**: write of `signup_type`. |
| `signup_prepare` | `115-119` | `getSignupAuthParam` | **Ported** as the decision that preparing a partner means signup_type `'signup'`; the write is the caller's. |
| `_signup_retrieve_partner` | `121-133` | `partnerFromSignupToken` | **Ported** for the resolution; the `raise_exception` UserError text is not ported because the controller treats an invalid token as a form error. `check_validity` is unused in Odoo 20. |
| `_signup_retrieve_info` | `135-163` | `retrieveSignupInfo` | **Ported**: an existing user contributes its login, a partner without user its email as login and email, null when the token has no partner. |
| `_get_login_date` | `165-171` | `getLoginDate` | **Ported**: the latest non-falsy login date as an integer timestamp, truncated to seconds like `int(timestamp)`, or null. |
| `_generate_signup_token` | `173-194` | `signupTokenExpirationHours`, `signupTokenPayload`, `generateSignupToken` | **Ported**: explicit expiration wins, reset uses `auth_signup.reset_password.validity.hours` or 4, signup uses `auth_signup.signup.validity.hours` or 144; the payload is `[partner.id, user_ids.ids, login_date, signup_type]`. The config parameter reads and `database.secret` are caller-supplied. |
| `_get_partner_from_token` | `196-203` | `decodeSignupToken`, `matchesSignupPartner`, `partnerFromSignupToken` | **Ported**: a valid, unexpired signature plus matching partner id, user ids, login date and signup_type. A token Odoo rejects by raising is rejected as null, as every caller treats it. The `browse` is a lookup callback. |

### `res.users` (`models/res_users.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `state` field and `_search_state` | `23-37` | none | **Out of scope** for the search: it returns an ORM `Domain`. The compute value is ported. |
| `_compute_state` | `39-42` | `computeUserState` | **Ported**: inactive, active when a login date exists, else invited/new. |
| `signup` | `44-95` | `prepareSignupValues` | **Ported** for the values decisions: known geolocation fields and language are not overwritten, an existing user keeps login/name/timezone, a new user gets the partner name, id, email fallback and company commands, and the returned (login, password) pair is mirrored. Token invalidation, user creation and `_notify_inviter` are the caller's. |
| `_get_signup_invitation_scope` | `97-99` | `signupInvitationScope` | **Ported**: the configured scope or `'b2b'` when empty. |
| `_signup_create_user` | `101-111` | `checkSignupCreateUser` | **Ported** for the two checks, in order: uninvited signup needs the b2c scope (signup error), and an email already used is a user error. The email-domain search and `_create_user_from_template` call are the caller's. |
| `_notify_inviter` | `113-118` | none | **Out of scope**: bus notification. |
| `_create_user_from_template` | `120-138` | `checkTemplateUserValues` | **Ported** for the three ValueError checks, in order: template user exists, a login is given, a name or partner is given. The copy and savepoint are the caller's. |
| `reset_password` | `140-151` | `resolveResetPasswordTarget` | **Ported**: login search first, email search only when it finds nothing, then no-account or multiple-accounts errors with the exact messages. Searches and `action_reset_password` are the caller's. |
| `action_reset_password` | `153-163` | `resetPasswordSignupType`, `resetPasswordMailErrorMessage` | **Ported**: create_user selects the signup type, and a caught mail delivery error becomes the mail-server UserError only for a connection-refused second argument, else the generic delivery one. The mail send is the caller's. |
| `get_reset_password_link` | `165-177` | `checkResetPasswordLinkAccess` | **Ported** for the three guards in Odoo order: admin, not self, active. The token preparation and URL are the caller's. |
| `_action_reset_password` | `179-267` | `resetPasswordActionGate`, `resetPasswordTemplateKind`, `missingEmailMessage`, `resetPasswordNotificationMessage` | **Ported** for the decisions: install/import mode skips, an archived user is refused, create mode picks the internal or portal template, a user without email is refused with its name, and the notification depends on the signup type. Template rendering, QWeb, mail creation and sending are out of scope. |
| `send_unregistered_user_reminder` | `269-296` | `unregisteredReminderWindow`, `formatInvitedUsers` | **Ported** for the [today - after_days, + 1 day) window and the `name (login)` labels. The search, grouping, template send and cron progress are out of scope. |
| `web_create_users` | `298-305` | `selectInactiveWebCreateUsers`, `planWebCreateUsers` | **Ported** for the selection (state new and login or email in the list) and the plan (create only emails without an invited user, reset the invited ones). The super call and reset action are the caller's. Odoo passes a set, so the new-email order is unspecified; the port keeps the submitted order. |
| `create` | `307-317` | none | **Out of scope**: ORM create and mail. |
| `write` | `319-323` | none | **Out of scope**: ORM write. |
| `_ondelete_signup_cancel` | `325-329` | none | **Out of scope**: ORM ondelete. |
| `copy` | `331-335` | none | **Out of scope**: ORM copy context. |

### `res.config.settings` (`models/res_config_settings.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `auth_signup_reset_password`, `auth_signup_uninvited`, `auth_signup_template_user_id` | `10-27` | `INVITATION_SCOPE_PARAM`, `RESET_PASSWORD_PARAM`, `SIGNUP_VALIDITY_PARAM`, `RESET_VALIDITY_PARAM` | **Out of scope** for the fields: storage and settings views. The parameter names and the installed defaults are exported as constants (`INSTALLED_INVITATION_SCOPE`, `INSTALLED_RESET_PASSWORD_ENABLED`). |

### `ir.http` (`models/ir_http.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_pre_dispatch` | `10-18` | none | **Out of scope**: HTTP session handling. |

### Controllers (`controllers/main.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `web_login` | `30-42` | none | **Out of scope**: HTTP response and redirect. |
| `web_auth_signup` | `44-98` | `authPageGate`, `signupErrorOutcome`, `signupEmailRedirect` | **Ported** for the decisions: the page needs a token or free signup, a UserError shows its message, a SignupError/assertion shows the duplicate-email message when the login exists else the generic message plus the error, and a known non-invited `signup_email` redirects to login. Rendering, mail and login are out of scope. |
| `web_auth_reset_password` | `100-136` | `authPageGate`, `resetPasswordPostPlan`, `resetPasswordErrorOutcome`, `resetPasswordSuccessMessage`, `signupEmailRedirect` | **Ported** for the decisions: the page needs a token or the reset setting, a token resets through the signup path, otherwise a login is required (assertion message), errors map to their messages and the success message depends on the token. Rendering and mail are out of scope. |
| `get_auth_signup_config` | `138-145` | `getAuthSignupConfig` | **Ported**: database manager hidden without list_db, signup enabled in b2c, reset enabled from its parameter. |
| `get_auth_signup_qcontext` | `147-162` | `buildSignupQContext` | **Ported**: known request parameters, config flags, session token fallback, token information merged with setdefault, invalid token error flag. Session access and rendering are the caller's. |
| `_prepare_signup_values` | `164-183` | `prepareSignupFormValues` | **Ported**: password confirmation, optional email validation, installed context language and known browser timezone. The unreachable `if not values` is documented in the function. |
| `do_signup` | `185-191` | none | **Out of scope**: commit and session authenticate. |
| `_signup_with_values` | `193-198` | none | **Out of scope**: authenticate. |
| `well_known_change_password` | `200-206` | none | **Out of scope**: HTTP redirect. |
| `AuthBaseSetup.base_setup_data` | `208-213` | none | **Out of scope**: controller response. |

### Shared helpers the addon uses

| Odoo 20 helper | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `SIGN_UP_REQUEST_PARAMS` | `addons/web/controllers/home.py:30-33` | `SIGN_UP_REQUEST_PARAMS` | **Ported**: the same 19 parameter names. |
| `single_email_re` | `odoo/tools/mail.py:804` | `SINGLE_EMAIL_RE` | **Ported**: the same anchored pattern. |
| `hmac`, `hash_sign`, `verify_hash_signed` | `odoo/tools/misc.py:1797-1883` | `hashSign`, `verifyHashSigned` | **Ported**: the same wire format (version byte, 8-byte little-endian expiration, HMAC-SHA256, Python JSON and tuple repr). Fixed vectors were generated with the Odoo Python code. `database.secret` is supplied by the caller. |

### Data and views

| Odoo 20 file | Rewrite entry point | Status and evidence |
| --- | --- | --- |
| `data/ir_config_parameter_data.xml` | `INSTALLED_INVITATION_SCOPE`, `INSTALLED_RESET_PASSWORD_ENABLED` | **Ported** as the installed default values (b2c, reset enabled). |
| `data/ir_cron_data.xml` | none | **Out of scope**: cron. |
| `data/mail_template_data.xml` | none | **Out of scope**: mail templates and their QWeb context. |
| `views/` | none | **Out of scope**: QWeb templates and settings views. |
| `static/` | none | **Out of scope**: frontend assets. |

## Known gaps

- **Password policy**: `auth_signup` itself has no password policy check; it only compares the two password fields. Policies live in other addons, so nothing is ported here.
- **Timezone canonicalization**: Odoo resolves the browser timezone through `ZoneInfo(browser_tz).key`; this port validates the name with `Intl.DateTimeFormat` and keeps it when it is in the supplied `all_timezones`. Alias-to-canonical rewriting is a gap.
- **Translations**: only the English source strings are ported.
- **Signing string encoding**: the Python tuple repr is reproduced for the ASCII scopes and messages `auth_signup` generates; exotic control characters in a custom scope are not fully escaped.
- **`_search_state`**: the search domain is an ORM concern and is not ported.
- **Token error text**: `_signup_retrieve_partner`'s `Signup token '%s' is not valid or expired` is not ported; an invalid token is a null result.

## Verification

- `bun check` in `packages/addon-auth-signup`: no type errors (15 files).
- `bun test` in `packages/addon-auth-signup`: 95 tests across 7 files, all passing.
- Odoo's own addon tests (`tests/test_auth_signup.py`, `test_login.py`,
  `test_reset_password.py`) are HTTP/ORM/mail integration tests, so they have no
  pure unit case to transcribe. Expected messages and defaults come from the
  source; token vectors were generated by running the Odoo Python
  `hash_sign`/`json.dumps` code on the same inputs.
