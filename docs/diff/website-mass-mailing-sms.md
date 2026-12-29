# Website mass mailing SMS

## Scope

Odoo 20 `website_mass_mailing_sms` (Newsletter Subscribe SMS Template) adds a
mobile subscription option to the newsletter block. Its Python code is a single
23-line file, `addons/website_mass_mailing_sms/controllers/main.py`, overriding
two helpers of `website_mass_mailing.controllers.main.MassMailController`; the
rest of the addon is a manifest, an `ir.model.fields.formbuilder_whitelist` data
call, QWeb snippets, a website-builder option asset, an SVG shape and i18n.
There is no JavaScript in the addon.

This slice adds the pure behavior in
`packages/addon-website-mass-mailing-sms`: one root entry point,
`packages/addon-website-mass-mailing-sms/index.ts`, with `lib/` private.
Tests import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-website-mass-mailing-sms` sits in tier 5,
above `addon-sms` (tier 4), matching the manifest dependencies
`website_mass_mailing` and `mass_mailing_sms` (neither has an addon package in
this repo yet; `mass_mailing_sms` builds on `addon-sms`). The package declares
no workspace dependency because every port takes plain values, so the tier
order, not an import, represents the Odoo dependency.

Out of scope: QWeb views, website-builder assets, shapes, i18n, the manifest,
and all request/env/session and ORM/DML plumbing.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; `addons/website_mass_mailing_sms/` unless stated otherwise.
Line numbers are that checkout's.

"Ported, verified" means the pure body is in `addon-website-mass-mailing-sms`
and a unit test asserts it; it does not mean the controller wiring or the
database writes are ported.

## Method mapping

| Odoo 20 method or item | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `MassMailController._get_value` | `controllers/main.py:10-17` | `resolveSubscriptionValue` | **Ported, verified**: super() value wins; for `mobile` only, a logged-in user gets `partner_id.phone` and a public visitor gets `session['mass_mailing_mobile']`. The session branch is an `elif` of the public-user check, so a logged-in user without a phone does not fall back to the session. Request, env, user and session reads stay with the caller. Evidence: `packages/addon-website-mass-mailing-sms/tests/subscription.test.ts` (6 tests). |
| `MassMailController._get_fname` | `controllers/main.py:19-23` | `resolveSubscriptionFieldName` | **Ported, verified**: `'mobile'` fills in an empty super() field name only for `subscription_type == 'mobile'`; other empty values stay `''`. Evidence: `packages/addon-website-mass-mailing-sms/tests/subscription.test.ts` (3 tests). |
| `formbuilder_whitelist('mailing.contact', ['mobile'])` | `data/ir_model_data.xml:4-9` | `MAILING_CONTACT_FORMBUILDER_WHITELIST` | **Ported, verified** as the model name and field list (`mailing.contact`, `['mobile']`); the ORM call that clears `website_form_blacklisted` (`addons/website/models/website_form.py:235-260`) is the caller's. Evidence: `packages/addon-website-mass-mailing-sms/tests/formbuilder.test.ts` (2 tests). |
| `__manifest__.py` | `3-23` | none | **Out of scope**: `depends ['website_mass_mailing', 'mass_mailing_sms']`, `auto_install True`, data file list and `website.website_builder_assets`. The tier order represents the dependency. |
| `views/snippets/snippets_templates.xml` | `1-59` | none | **Out of scope**: QWeb templates, xpath attribute transforms (class `s_subscription_list`, input `type="tel"`, `name="mobile"`, placeholder `+1 555-555-1234`), snippet keywords and SVG references. |
| `static/src/website_builder/newsletter_layout_option.xml` | `1-16` | none | **Out of scope**: website-builder asset adding the "SMS Subscription" `BuilderSelectItem` with `view: website_mass_mailing_sms.s_newsletter_block_sms_template` and `attribute: sms`. |
| `static/shapes/s_newsletter_sms_notifications.svg` | — | none | **Out of scope**: static asset. |
| `i18n/` | — | none | **Out of scope**: translations. |
| `TestWebsiteMassMailingSMS.test_mailing_sms_unsubscribe_url_multi_company_partner` | `tests/test_website_mass_mailing_sms.py:29-51` | none | **Gap**: see below. |

The super() behavior that this addon extends is
`website_mass_mailing/controllers/main.py:37-47` (`_get_value` returns user
email or `session['mass_mailing_email']` for `'email'` and `None` otherwise;
`_get_fname` returns `'email'` or `''`). The port takes those results as
`baseValue` / `baseFieldName` inputs.

## Gaps

- **Multi-company SMS opt-out URL** (`tests/test_website_mass_mailing_sms.py:29-51`):
  the Odoo test shipped with this addon sends an SMS mailing to two partners of
  different companies and asserts that each body contains the host of the
  website resolved from the recipient's own company
  (`http://website-a.test/sms/<id>/` and `http://website-b.test/sms/<id>/`)
  and not the other one. That resolution lives upstream in
  `mass_mailing_sms/wizard/sms_composer.py:19-29` (`_get_unsubscribe_url` using
  `mailing.mailing._get_recipient_base_url()`), `mass_mailing_sms/models/mailing_mailing.py:340`
  and `website/models/ir_model.py:9` (`get_base_url`), plus SMS sending and
  gateway mocking. None of it is in `website_mass_mailing_sms`; it is storage,
  request and website resolution, so it is not ported here.
- **Controller routes**: `MassMailController` inherits the `/website_mass_mailing/is_subscriber`
  and `/website_mass_mailing/subscribe` routes from
  `website_mass_mailing/controllers/main.py:14-35,49-74`, which read and write
  `mailing.list`, `mailing.subscription` and `mailing.contact`. The port
  covers only the two overridden decision helpers; running the routes is the
  caller's.
- **Data and asset effects**: applying `formbuilder_whitelist` (a raw SQL
  update of `ir_model_fields`), installing snippets, the builder option, the
  SVG shape and translations are storage/asset installation, not ported.
- **No differential run**: every expected value is transcribed from the pinned
  Odoo 20 source. No live Odoo instance was run to compare runtime behavior.
