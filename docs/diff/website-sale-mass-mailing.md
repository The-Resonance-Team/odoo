# website_sale_mass_mailing

Pure `website_sale_mass_mailing` (Checkout Newsletter) decisions live in
`packages/addon-website-sale-mass-mailing/lib/` and are exported from
`@odoo/addon-website-sale-mass-mailing`. Recordsets, ORM fields, QWeb views,
assets and translations stay with the caller. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`.

"**Ported, verified**" means unit tests in
`packages/addon-website-sale-mass-mailing/tests/` assert the behavior derived
from the cited source; it is not a differential run against a live Odoo.

## Scope

`addons/website_sale_mass_mailing/`: `models/res_config_settings.py` (36
lines), `models/website.py` (8 lines), `controllers/main.py` (21 lines),
`static/src/builder/options/product_snapshot_snippet_info.js` (3 lines),
`static/src/builder/options/product_snapshot_fragments.xml` (22 lines), and
`views/templates.xml` (21 lines). The package imports no other workspace
package, so it sits in **Tier 1** of `.dependency-cruiser.cjs`.

## Method mapping

| Odoo 20 method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `res.config.settings._compute_is_newsletter_enabled` | `models/res_config_settings.py:16-26` | `computeIsNewsletterEnabled`, `NEWSLETTER_VIEW_XMLID` | **Ported, verified** for the value (the website's `is_view_active` flag on `website_sale_mass_mailing.newsletter`) and the xmlid passed to the caller's predicate. `with_context(website_id=...)`, `website.is_view_active` and the stored field are out of scope. Evidence: `tests/newsletter-settings.test.ts`. |
| `res.config.settings.set_values` | `models/res_config_settings.py:30-36` | `planNewsletterViewActivation` | **Ported, verified** for the activation plan: no website → no update; otherwise write `active = is_newsletter_enabled` only when the current view active flag differs. `super().set_values()`, `website.viewref` and the ORM write are out of scope. Evidence: `tests/newsletter-settings.test.ts`, after `test_newsletter_enabled_per_website` (`tests/test_res_config_settings.py:38-59`), which enables the newsletter view independently on two websites. |
| `WebsiteSale._handle_extra_form_data` | `controllers/main.py:12-21` | `shouldSubscribeToNewsletter`, `planNewsletterSubscription`, `NEWSLETTER_FORM_FIELD` | **Ported, verified** for the subscription guard (truthy `extra_form_data['newsletter']` and `address_values['email']`) and the plain arguments to `subscribe_to_newsletter` (`subscription_type='email'`, `value=email`, `fname='email'`, `address_name=address_values['name']`, caller-supplied `listId`). The `super()` call, `self.env.website.newsletter_id` lookup and the subscription itself are out of scope. Odoo ships no test for this hook; cases derive from the source in `tests/checkout-subscription.test.ts`. |
| `productSnapshotSnippetInfo.fields.push("website_absolute_url")` | `static/src/builder/options/product_snapshot_snippet_info.js:1-3` | `withWebsiteAbsoluteUrlField`, `BASE_PRODUCT_SNAPSHOT_SNIPPET_FIELDS`, `PRODUCT_SNAPSHOT_SNIPPET_INFO_FIELDS` | **Ported, verified** for the appended field and the resulting field list. `registry.category(...).add`, `modelDisplayName`, `getSnippetName` and `additionalRenderingContext` stay in `mass_mailing_sale`. Evidence: `tests/product-snapshot.test.ts`. |
| Product snapshot fragment href `{{record.website_absolute_url or "#"}}` | `static/src/builder/options/product_snapshot_fragments.xml:5,12,19` | `productSnapshotHref` | **Ported, verified** for the shared href fallback (`website_absolute_url` or `"#"`) across the columns, card and aside fragments. QWeb inheritance and rendering are out of scope. Evidence: `tests/product-snapshot.test.ts`. |
| `website_sale_mass_mailing.newsletter` checkout checkbox | `views/templates.xml:4-21` | `shouldShowCheckoutNewsletterCheckbox`, `NEWSLETTER_VIEW_XMLID`, `NEWSLETTER_FORM_FIELD` | **Ported, verified** for the visibility decision: the newsletter view is active (the setting) and `t-if="is_anonymous_cart"` holds. The QWeb checkbox markup, `website_sale.address_form_fields` inheritance and the `active="False"` default view record are out of scope. Evidence: `tests/newsletter-settings.test.ts`. |
| `res.config.settings` fields | `models/res_config_settings.py:9-12` | none | Gap (ORM field storage): `is_newsletter_enabled` stored computed boolean and `newsletter_id` Many2one related to `website_id.newsletter_id`. |
| `website.newsletter_id` field | `models/website.py:6-8` | none | Gap (storage): Many2one to `mailing.list` labelled "Newsletter List". |
| `res_config_settings_view_form` setting | `views/res_config_settings_views.xml:4-28` | none | Gap (view): `newsletter_address` setting, group `mass_mailing.group_mass_mailing_user` and `required="is_newsletter_enabled"`. |
| Manifest, assets and i18n | `__manifest__.py:3-24`, `i18n/*` | none | Gap (packaging): `auto_install`, dependencies on `website_sale`, `website_mass_mailing` and `mass_mailing_sale`, `mass_mailing.assets_builder` bundle and translations. |

## Gaps

- **Storage and ORM plumbing**: `website.newsletter_id` and the two
  `res.config.settings` fields, `with_context(website_id=...)` website
  resolution, `ir.ui.view.is_view_active` / `viewref`, `super().set_values()`
  and the `ir.ui.view.active` write.
- **Subscription execution**: `MassMailController.subscribe_to_newsletter` in
  `website_mass_mailing/controllers/main.py:77-122` (contact parsing, session
  value, mailing-list public check, contact/subscription creation and opt-out
  reset), plus the inherited `portal`/`website_sale` controller chain and
  `self.env.website.newsletter_id` lookup. The port returns the plain arguments
  so the caller performs the subscription.
- **Views, assets and translations**: the settings form extension, the QWeb
  templates, the three inherited product snapshot fragments, the
  `mass_mailing.assets_builder` bundle and all `i18n` catalogues.
- **Unverified integration behavior**: no differential run against a live
  Odoo 20 installation; the Odoo Python test
  (`tests/test_res_config_settings.py:38-59`) is a `TransactionCase` that
  cannot run without the ORM, so its per-website activation expectation is
  reproduced as a pure state-transition test.

## Intentional differences

- Functions take plain values and callbacks instead of recordsets, contexts or
  browser services; ids are plain numbers and `listId` may be `null` or
  `undefined` until the caller resolves `website.newsletter_id`.
- `withWebsiteAbsoluteUrlField` returns a new array rather than mutating the
  imported `productSnapshotSnippetInfo.fields` array in place.
- `planNewsletterSubscription` returns `null` instead of performing the
  `subscribe_to_newsletter` side effect; `planNewsletterViewActivation`
  returns `null` when no write is needed.
