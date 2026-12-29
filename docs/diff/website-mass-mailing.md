# website_mass_mailing

Odoo 20 addon: `website_mass_mailing` (pinned ref `67611077d3ee`; commit
`fb5428122739cbcd8345c1a516f96ded1efb1ab3`, "IAP: remove iap JSON-RPC routes").
Depends on `website`, `mass_mailing`, `google_recaptcha`.

Scope: the Python controllers that back the newsletter snippet
(`/website_mass_mailing/is_subscriber`, `/website_mass_mailing/subscribe`) and
the website form bridge for `mailing.contact`. Views, QWeb snippets, JS
interactions/builder plugins, SCSS, assets, tours, i18n and static media are
not ported (no UI runtime in this repo).

## Ported (pure/domain decisions)

| Odoo surface | Ported as | Evidence |
| --- | --- | --- |
| `MassMailController._get_fname` (email -> `email`, else empty) | `subscriptionFieldName` | `controllers/main.py`; `tests/subscription.test.ts` |
| `MassMailController._get_value` (logged-in email, else session `mass_mailing_email` for public email subscriptions) | `resolveVisitorSubscriptionValue` | `controllers/main.py`; `tests/subscription.test.ts` |
| `MassMailController.is_subscriber` result/warn decision (internal user + missing/inactive list warns; otherwise count by `contact_id.<fname>` with `opt_out=False`) | `computeIsSubscriber` | `controllers/main.py`; `tests/subscription.test.ts` |
| `MassMailController.subscribe` recaptcha action and toast responses (`website_mass_mailing_subscribe`, success "Thanks for subscribing!", danger on recaptcha `UserError`) | `RECAPTCHA_SUBSCRIBE_ACTION`, `subscribeSuccessToast`, `recaptchaErrorToast` | `controllers/main.py`; `tests/subscription.test.ts` |
| `subscribe_to_newsletter` subscription type handling (`email` parses formatted email and falls back to `address_name`; `mobile` uses raw value; other types invalid) | `resolveSubscriptionContact`, `subscriptionNormalizedField`, `INVALID_SUBSCRIPTION_TYPE` | `controllers/main.py`; `tests/subscription.test.ts` |
| `subscribe_to_newsletter` private-list guard (existing non-public list blocked for non-internal users; deleted list is not blocked) | `isPrivateListSubscriptionBlocked`, `privateListBlockedToast` | `controllers/main.py`, `tests/test_mailing_controllers.py`; `tests/subscription.test.ts` |
| `subscribe_to_newsletter` existing-subscription branch (opted-out subscription is reactivated; active subscription is left as-is) | `decideExistingSubscription` | `controllers/main.py`; `tests/subscription.test.ts` |
| `subscribe_to_newsletter` new-subscription branch (logged-in user with matching normalized partner email uses `_update_subscription_from_email`; otherwise find/create contact + create subscription) | `planNewSubscription` | `controllers/main.py`, `tests/test_controllers.py`; `tests/subscription.test.ts` |
| `WebsiteNewsletterForm._handle_website_form` missing/private `list_ids` guard and error messages | `parseWebsiteFormListIds`, `guardMailingContactWebsiteForm`, `cannotSubscribeToPrivateListsError` | `controllers/website_form.py`; `tests/website-form.test.ts` |
| `WebsiteNewsletterForm.insert_record` authenticated self-subscribe shortcut eligibility (mailing.contact, logged-in, `Command.SET` list_ids, normalized email matches partner) and post-update contact reuse/link plan | `shouldReuseAuthenticatedMailingContact`, `isCommandSet`, `commandSetIds`, `planAuthenticatedMailingContactInsert` | `controllers/website_form.py`; `tests/website-form.test.ts` |
| `ir_model_data.xml` mailing.contact website form metadata/whitelist | `MAILING_CONTACT_FORM_METADATA`, `WEBSITE_FORM_MAILING_CONTACT_WHITELIST` | `data/ir_model_data.xml`; `tests/website-form.test.ts` |

## Intentional differences / known gaps

- The HTTP/jsonrpc routes, request/session access, ORM searches/writes,
  `mailing.list`/`mailing.contact`/`mailing.subscription` model behavior, and
  `mass_mailing` base controller helpers (`_check_mailing_email_token`,
  mailing portal flows) are not ported. The package exposes only pure
  decisions; an app/service layer must perform the DB lookups and mutations.
- `tools.parse_contact_from_email` is not reimplemented. `resolveSubscriptionContact`
  accepts parsed name/value inputs so callers can supply Odoo-equivalent parsing.
- `subscribe_to_newsletter` stores `request.session[f'mass_mailing_{fname}']`
  before the private-list check; this side effect is documented but not modeled.
- Odoo's `subscribe` route ignores the dict returned by `subscribe_to_newsletter`
  for a private list (it always returns the success toast). The early return
  still prevents subscription creation (`test_private_list_requires_internal_user`
  asserts no contact). The pure guard captures the block decision; callers that
  want exact Odoo toast parity for this quirk must preserve the route's
  "ignore return, return success" behavior.
- `website_form.insert_record`'s call to `super()`/actual record creation and
  the `mailing.list._update_subscription_from_email` side effects are out of
  scope; only the decision/plan is ported.
- Frontend snippets, popup/subscribe JS interactions, website builder options,
  SCSS, tours, translations and mail theme footer extension are out of scope.
- The Odoo addon depends on `mass_mailing`; no `addon-mass-mailing` package
  exists in this workspace, so the package declares workspace deps on
  `@odoo/addon-website` and `@odoo/addon-google-recaptcha` only. This is an
  intentional packaging gap until a mass-mailing addon package exists.

## Unknown / not verified

- Mobile (`sms`/phone) subscription end-to-end behavior beyond the controller
  branch: Odoo 20 `website_mass_mailing` exposes `mobile` handling in code, but
  the shipped tests cover email flows; no SMS-specific website_mass_mailing test
  was executed here.
- The exact runtime interaction with recaptcha middleware/transport beyond the
  `website_mass_mailing_subscribe` action name (covered by Odoo controller code,
  not by a local runtime test).
- Multi-website/mailing-list company interactions outside the copied Odoo tests
  (those tests were not executed in this environment).

Evidence: `odoo-old/addons/website_mass_mailing/{__manifest__.py,controllers/main.py,controllers/website_form.py,data/ir_model_data.xml,tests/*}` at ref `67611077d3ee`.