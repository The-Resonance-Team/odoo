# Website profile

## Scope

Odoo 20 `website_profile` lets website visitors see user profiles, ranks and
badges, and validates a user's email to grant karma. It extends `res.users`
(website-related inherited fields plus the validation-token helpers),
`website` (`karma_profile_min`, default 150) and `gamification.badge`
(publication mixin), and adds the `/profile/user`, `/profile/users`,
`/profile/ranks_badges` and `/profile/validate_email` controllers. The Python
side is small (`models/res_users.py` is 73 lines, `controllers/main.py` 334);
most of the addon is QWeb views, assets and translations.

The rewrite's storage already exists in the user/partner and gamification
schemas. Storage is not behavior. This slice adds the pure behavior in
`packages/addon-website-profile`: one root entry point,
`packages/addon-website-profile/index.ts`, with `lib/` private. Tests import
only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-website-profile` sits in tier 5, above `addon-mail` (tier 2),
`addon-gamification` (tier 3) and `addon-website` (tier 4) once those peers
land. The package imports no addon today because its functions take plain
values.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_profile/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-website-profile` and unit-tested; it
does not mean the ORM wiring, request state, mail delivery or DML around it is
ported.

## Method mapping

### `res.users` (`models/res_users.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `country_id`, `city`, `website`, `website_description`, `website_published` related inherited fields | `18-24` | none | **Out of scope**: ORM field definitions over `partner_id`; the columns belong to the user/partner storage. |
| `_generate_profile_token` | `26-40` | `resolveProfileUuid`, `formatMidnight`, `profileTokenPayload`, `generateProfileToken` | **Ported** for the pure part: the stored uuid is kept when truthy (empty string generates), otherwise the caller stores the generated one; the payload is the local-midnight timestamp, uuid, user id and email joined by `-`, hashed as lowercase hex SHA-256. `ir.config_parameter` read/write and `uuid.uuid4()` are the caller's. |
| `_send_profile_validation_email` | `42-66` | `planProfileValidationEmail`, `profileValidationParams`, `quotePlus`, `urlEncode`, `buildProfileValidationUrl` | **Partially ported**: no email means no send; without the mail template Odoo still returns True; with it, the params (`token`, `user_id`, `email`, then kwargs) and the token URL are built with Odoo's `quote_plus` encoding. Template rendering, sudo context, notification layout and `send_mail_batch` are out of scope. |
| `_process_profile_validation_token` | `68-73` | `processProfileValidationToken` | **Ported**: the token must equal the freshly generated one AND karma must be exactly 0; the accepted result carries the new karma `VALIDATION_KARMA_GAIN` (3). `ensure_one` and the write are out of scope. |

### `website` and `gamification.badge`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `website.karma_profile_min` | `models/website.py:7-10` | `DEFAULT_KARMA_PROFILE_MIN`, `checkUserProfileAccess` | **Ported** default (150) and its use in the profile-access comparison; the website column is storage only. |
| `gamification.badge` `_inherit` with `website.published.mixin` | `models/gamification_badge.py:6-8` | none | **Out of scope**: model inheritance and publication mixin; badge publication is read as an input where a display decision needs it. |

### `WebsiteProfile` (`controllers/main.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_users_per_page`, `_pager_max_pages` | `23-24` | `USERS_PER_PAGE`, `PAGER_MAX_PAGES`, `computePageCount`, `computePagerScope` | **Ported**: 30 and 5, `ceil(total / 30)` and `page_count if page_count < 5 else 5`. |
| `_check_avatar_access` | `29-39` | `checkAvatarAccess` | **Ported**: an existing, published user with karma > 0. The browse/exists `try/except` is the null user input here. |
| `_check_user_profile_access` | `41-60` | `checkUserProfileAccess`, `profileAccessDenialMessage` | **Ported** decision with Odoo's branch order: own profile always; unpublished is private; missing is not found; visitor karma strictly below `karma_profile_min` is denied. Odoo returns a translated string or raises `NotFound`; the record, request and rendering are out of scope. |
| `_prepare_user_values` | `62-70` | `prepareUserValues`, `stripEditTranslations` | **Partially ported**: session flags default to False and `edit_translations` is removed from the params. `request.env.user`, `request.session` and `website.is_public_user()` (the `addon-website` peer) are supplied by the caller or out of scope. |
| `_prepare_user_profile_parameters` | `72-73` | none | **Out of scope**: identity hook returning `post` unchanged; the route passes kwargs through. |
| `_prepare_user_profile_values` | `75-82` | `prepareUserProfileValues` | **Ported**: `uid`, user/main object, `is_profile_page` and `can_edit_country = partner and partner._can_edit_country()`. The request user is an input. |
| `get_user_profile_avatar` | `84-98` | `isAllowedAvatarField`, `AVATAR_FIELDS` | **Partially ported**: the four-field whitelist (`image_128`, `image_256`, `avatar_128`, `avatar_256`; anything else is Forbidden). The image size guess (`tools.image`) and the binary HTTP response are out of scope. |
| `_prepare_url_from_info` | `100-112` | `prepareUrlFromInfo` | **Ported**: same netloc, then `/forum`, `/slides` or below them, returning the Referer verbatim and the label; otherwise both null. The Odoo test is mirrored. |
| `view_user_profile` | `114-125` | none | **Out of scope**: HTTP route and QWeb render. |
| `save_edited_profile` | `129-152` | `resolveEditedUserId`, `canEditProfile`, `checkProfileEditAllowed`, `editProfileValues`, `checkCountryChangeAllowed` | **Ported** decisions and values: user id falls back to the current user; an admin may edit anyone, otherwise only their own profile with non-zero karma; the qcontext carries the six fields, `image_1920` only when present, and `website_published` only for the current user; a country change is refused when the partner cannot edit its country and the values differ. The two `UserError`s become message strings; the write is out of scope. |
| `_prepare_badges_domain` | `156-163` | `prepareBadgesDomain` | **Ported**: published, and `challenge_ids.challenge_category = value` ANDed in front when the `badge_category` key is present (an empty string counts). |
| `_prepare_ranks_badges_values` | `165-181` | `shouldLoadRanks`, `sortRanksByKarmaMinDesc`, `sortBadgesByGrantedCount` | **Partially ported**: ranks only without `badge_category`, ordered `karma_min DESC`; badges ordered by `granted_users_count` descending (stable). The ORM searches and render values are out of scope. |
| `view_ranks_badges` | `183-189` | none | **Out of scope**: HTTP route and QWeb render. |
| `_prepare_all_users_values` | `193-205` | `prepareAllUsersValues` | **Ported**: id, name, company name, rank name, karma, badge count (all badges) and publication flag per user; empty Many2one names become null. |
| `view_all_users_page` | `207-289` | `allUsersDomain`, `computePageCount`, `computePagerScope`, `groupByOrAll`, `prepareRenderValues`, `karmaGainRange`, `positionMapFromResults`, `applyKarmaPositions`, `applyCurrentUserPosition`, `shouldIncludeCurrentUser`, `top3Users` | **Partially ported**: the domain (karma > 1, published, optional name/company ilike), pager arithmetic, group_by default, gain date boundaries, position fallbacks (`max + 1`, current user 0), stable position sort, current-user inclusion and top3 rule. ORM searches, browsing, the pager object and QWeb render are out of scope. |
| `_get_position_map` | `291-297` | `positionMapFromResults` | **Partially ported**: result rows keyed by `user_id`. The karma/rank queries behind them belong to `addon-gamification`. |
| `_get_user_tracking_karma_gain_position` | `299-310` | `karmaGainRange` | **Partially ported**: the week/month/all boundaries. `_get_tracking_karma_gain_position` is a `res.users` method from `gamification`, out of scope here. |
| `send_validation_email` | `315-320` | `shouldSendValidationEmail` | **Partially ported**: the mail is sent only when the current uid is not the website public user; the session flag is set either way. Mail and session writes are out of scope. |
| `validate_email` | `322-328` | none | **Out of scope**: HTTP redirect and session write; the token check it calls is ported in `processProfileValidationToken`. |
| `validate_email_done` | `330-334` | none | **Out of scope**: JSON-RPC route clearing two session flags. |

### Portal (`controllers/portal.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `CustomerPortalProfile._validate_address_values` | `10-19` | `shouldResetValidationEmailSent` | **Ported** predicate: current user's partner, an `email` key present, and a different email. The session write and the `super()` address validation are out of scope. |

### Views (`views/website_profile.xml`)

| Odoo 20 template expression | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| EDIT / EDIT PROFILE button condition | `104,117` | `canEditProfile` | **Ported**: `(env.user == user and user.karma != 0) or env.user._is_admin()`. |
| `(not verified)` marker | `115` | `isProfileVerified` | **Ported**: shown only when karma is exactly 0. |
| Next-rank progress circle | `213-262` | `computeRankProgress`, `computeKarmaToNextRank` | **Ported**: percentage `int(100*(karma-rank_min)/(next_min-rank_min))` only for a positive span, 100 with a rank and no next, 0 otherwise; xp to next rank or the karma itself. |
| Sidebar badge count | `168-170` | `countPublishedBadges` | **Ported**: only badges whose `badge_id.website_published` is true. |
| Get/All Badges links | `290-304` | `ranksBadgesUrl` | **Ported**: category query only when there are no badges and a category is set. |
| Badge header image choice | `381-389` | `badgeImageKind`, `badgeLevelImagePath` | **Ported**: level SVG only without an image and with a level, else the image field. |
| Top3 card karma gain | `486-493` | `rankMedalImagePath`, `karmaGainBadgeClass`, `karmaGainLabel` | **Ported**: 1-based medal path, success class for positive gain, warning otherwise, `+ ` prefix only when positive. |
| All-user card karma gain and period | `515-523` | `karmaGainBadgeClass`, `karmaGainLabel`, `karmaGainPeriodLabel` | **Ported**: the same badge plus `this week` / `this month` / `All time `. |
| Email validation banner | `555-581` | `emailValidationBanners`, `validationAlertClasses`, `myAccountRedirect` | **Ported**: the if/elif chain plus the separate done `t-if`, the alert class defaults and `/my/account?redirect=…`. |
| Pager | `535-553` | `computePageCount`, `computePagerScope` | **Partially ported**: the page count and scope it reads; the markup is out of scope. |
| Remaining templates and inheritance views | `website_views.xml`, `gamification_badge_views.xml` | none | **Out of scope**: presentation and view wiring. |

### Other addon files

- `data/mail_template_data.xml`: the `validation_email` mail template. **Out of scope** (mail rendering); the token URL it consumes is ported.
- `security/ir.access.csv`: access rights. **Out of scope**.
- `static/src/**` (profile editor/validation interactions, SCSS, images) and `static/tests/tours/**`: frontend JS and assets. **Out of scope**.
- `i18n/**`: translations. **Out of scope**; the English source strings are the defaults in the ported messages.
- `__manifest__.py`, `__init__.py`, `models/__init__.py`, `controllers/__init__.py`, `tests/__init__.py`: module wiring. **Out of scope**.

## Odoo tests

| Odoo 20 test | Source | Rewrite |
| --- | --- | --- |
| `test_prepare_url_from_info` | `tests/test_website_profile.py:14-37` | **Mirrored** in `tests/url-from.test.ts`, including the other-domain cases and the null referer. |
| `test_save_change_description` | `39-47` | **Out of scope**: browser tour of the profile editor. |
| `test_profile_page_in_non_default_language` | `49-58` | **Out of scope**: HTTP render and language activation. |
| `test_portal_access` | `60-92` | **Out of scope**: browser tour of portal access. |
| `test_leaderboard_pagination_by_period` | `94-...` | **Partially**: the week/month/all date boundaries are in `tests/leaderboard.test.ts`; the karma ranking it asserts belongs to `addon-gamification` and is not reimplemented here. |
| `test_load_website_profile_technical_pages` | `tests/test_website_profile_technical_page.py:8-10` | **Out of scope**: HTTP route validation for `/profile/users` and `/profile/ranks_badges`. |

## Out of scope

- Every HTTP route and QWeb render, and the request/session state around them.
- ORM reads and writes, record browsing, pager objects, `ir.config_parameter`
  storage, and the `res.users` write that grants karma.
- Mail template rendering and delivery (`validation_email`, `send_mail_batch`).
- The `website` and `gamification` peer addons themselves: `is_public_user`,
  `_get_karma_position`, `_get_tracking_karma_gain_position`,
  `_get_next_rank` and rank/badge models are inputs or belong to those
  packages.
- Frontend interactions, SCSS, images, tours, translations, security and view
  wiring.

## Unknown

- The exact prefix list Odoo's `Domain.AND` produces is not established; the
  rewrite returns an explicitly equivalent prefix domain (`['&','&','|', …]`).
- The `not_found` branch of `_check_user_profile_access`: `website_published`
  is a related field and may read False on a missing user, making the private
  branch win before `exists()`. The rewrite preserves Odoo's literal branch
  order; which branch a truly missing id reaches is not verified.
- Runtime parity: no differential run against Odoo. `website_profile` has no
  unit tests for the model helpers, so their expected values come from the
  source. The Odoo test suite only covers the URL-from helper, the leaderboard
  through the database, and HTTP/tours.
- Badge/rank ordering ties: Odoo's search order is decided by the database, so
  equal keys have no guaranteed order; the rewrite keeps the input order
  (stable sort).
- Translated labels and session-backed banner state are caller inputs here;
  their runtime values were not compared.

## Intentional differences

- Odoo's QWeb/context dict keys are snake_case; the TypeScript values use
  camelCase (`companyName`, `badgeCount`, `urlFrom`, …), with the source key
  named in each doc comment.
- Odoo `False` (empty Many2one name, empty session flag) is `null`/`false`
  here; an absent dict entry (`None` from `kwargs.get`) is `undefined`, which
  stays distinct from `null` where Python distinguishes `None` from `False`.
- Denial strings and `UserError`/`NotFound` are returned as decisions or
  message strings instead of being raised.
- `karmaGainRange` returns JavaScript `Date`s (date part only) instead of
  Python `date`s.
- Controller helpers return the values or plans they computed instead of
  performing the write, mail or session side effect.