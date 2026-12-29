# Website partner

Odoo 20 `website_partner` extends `res.partner` with website publication fields, a
partner page controller and Schema.org structured data. This slice ports its pure
behavior into `packages/addon-website-partner`, whose only entry point is
`packages/addon-website-partner/index.ts`; `lib/` is private and tests import the
entry point only. Odoo references are the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_partner/`), and line numbers are that checkout's.

The addon has no `tests/` directory, so there are no Odoo test expectations to port;
the unit tests transcribe the source instead. "Ported, verified" means a test asserts
the pure decision; it is not a differential claim against a running Odoo. The addon
sits in tier 1 of `.dependency-cruiser.cjs` because it imports no other package.

## Scope

`models/res_partner.py` (79 lines), `models/res_users.py` (10 lines),
`controllers/main.py` (32 lines), the two `mail.message.subtype` records of
`data/website_partner_data.xml` and the manifest. Views, templates, translations and
demo data are QWeb or data loading.

## Method mapping

### `res.partner` (`models/res_partner.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_name`, `_inherit` | `8-9` | `RES_PARTNER_MODEL`, `PARTNER_MODEL_INHERITS` | **Ported**, verified: the model is `res.partner` and it inherits `res.partner`, `website.seo.metadata` and `website.structured_data.mixin`. |
| `website_description` | `11` | `PARTNER_WEBSITE_FIELDS` | **Ported** for the field metadata, verified by the full descriptor assertion: Html, label "Website Partner Full Description", `strip_style=True`, `sanitize_overridable=True`, `translate=html_translate`, `prefetch=False`. Storage, sanitization and rendering are gaps. |
| `website_short_description` | `12` | `PARTNER_WEBSITE_FIELDS` | **Ported** for the field metadata, verified: Text, label "Website Partner Short Description", `translate=True`. Storage is a gap. |
| `is_published` | `13` | `PARTNER_WEBSITE_FIELDS`, `IS_PUBLISHED_FIELD` | **Ported** for the explicit metadata, verified: Boolean with `tracking=True`; the inherited index, copy and default behavior is not restated. |
| `_compute_website_url` | `15-19` | `partnerWebsiteUrl`, `partnerPath` | **Ported** for the override decision, verified for an id and for 0/false/null/undefined: a partner with an id gets `/partners/<slug>`, a new record keeps the inherited value (returned as null). `ir.http._slug` is the caller's. |
| `_track_log_get_default_subtype` | `21-27` | `partnerTrackingSubtype` | **Ported** for the decision, verified branch by branch: `is_published` tracked uses the published/unpublished subtype when its xmlid resolves, otherwise the super() subtype; another tracked field keeps the super() subtype; a missing subtype on one side never falls back to the other. `env.ref` resolution is the caller's. |
| `_prepare_jsonld_vals` | `29-53` | `preparePartnerJsonldVals` | **Ported** for the dictionary, verified for a person, a company, every optional property, empty optionals, a non-empty address and an image: Organization for companies else Person, `@id` `<url>/#<type>`, name and mainEntityOfPage, then telephone/email/url/description only when truthy, the PostalAddress when non-empty and the image as base URL plus relative URL. `_get_localized_absolute_url`, `get_base_url`, `_build_postaladdress_jsonld_vals` and `website.image_url` are inputs. |
| `_get_breadcrumb_items` | `55-60` | `getPartnerBreadcrumbItems` | **Ported**, verified for both page kinds and for not mutating the inherited list: the inherited items, then ("Find Resellers", "/partners"), then the partner on a detail page. The English msgids are untranslated; super() items and translation are the caller's. |
| `_build_profilepage_jsonld_vals` | `62-68` | `buildProfilePageJsonldVals` | **Ported**, verified: ProfilePage with the partner URL and the partner schema as mainEntity. |
| `_get_jsonld_dict` | `70-79` | `planPartnerJsonldAppend`, `RESELLERS_COLLECTION` | **Ported** for the append decision, verified for the three cases: a detail page appends the ProfilePage; a non-empty list appends the `_build_collectionpage_jsonld_vals("Resellers", "/partners", self, name_field="display_name")` arguments; an empty list appends nothing. The CollectionPage builder and JSON serialization are gaps. |

### `res.users` (`models/res_users.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `get_website_meta_i18n_value` | `9-11` | `delegateWebsiteMetaI18nValue` | **Ported** for the delegation, verified: a `res.users` request is retargeted to `res.partner`, any other model is unchanged and the request is not mutated. The partner's translation lookup (SEO metadata mixin, SQL) is a gap. |

### Controller (`controllers/main.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_partners_detail_values` | `9-16` | `partnerDetailValues` | **Ported** for the template values, verified for identity and both structured-data shapes: main_object and partner are the same value, edit_page is False and structured_data is passed through (False when `_render_jsonld` returns none). The sudo browse and `_render_jsonld` are the caller's. |
| `partners_detail` route | `19` | `PARTNERS_PATH`, `PARTNER_PAGE_TEMPLATE` | **Ported** as constants: the `/partners` path and the rendered template xmlid. The route pattern, public auth and website flag are gaps. |
| `partners_detail` decision | `20-32` | `decidePartnerDetail` | **Ported** for the decision tree, verified for render, redirect, unresolved segment, missing partner, unpublished public user, editor on unpublished and editor redirect: an id is required; the partner must exist and be published unless the user is a restricted website editor; a stale slug redirects to the canonical path; otherwise render. `_unslug`, `_slug`, `exists`, `has_group`, `request.render`, `request.redirect` and `request.not_found` are the caller's. |

### Data and manifest

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `mt_partner_published`, `mt_partner_unpublished` | `data/website_partner_data.xml` | `PARTNER_SUBTYPE_RECORDS`, `PARTNER_PUBLISHED_SUBTYPE_XMLID`, `PARTNER_UNPUBLISHED_SUBTYPE_XMLID` | **Ported** as data descriptors, verified: name, res_model `res.partner`, `default=False` and description for both subtypes. Creating the records is a gap. |
| `base.main_partner` publication | `data/website_partner_data.xml` | none | Gap: a data write (`is_published=True`). |
| Manifest | `__manifest__.py` | none | Gap: module registration, dependencies and data loading are not ported. |

## Gaps

- **Field storage and rendering.** The `website_description` HTML column and its
  `strip_style`/`sanitize_overridable`/`html_translate` read and write behavior, the
  translated `website_short_description` column, and `is_published` storage, index,
  copy and inherited `website_published` related field are ORM/storage work.
- **Slugs.** `_compute_website_url` needs `ir.http._slug` (which reads `seo_name`) and
  the `website_url` column; `partnerWebsiteUrl` takes the slug as a value.
- **Publish tracking.** The `mail.message.subtype` records, their `env.ref`
  resolution, the tracking machinery and message posting are not ported;
  `partnerTrackingSubtype` only decides which subtype applies.
- **Structured data.** `_get_localized_absolute_url`, `get_base_url`,
  `_build_postaladdress_jsonld_vals`, `website.image_url`,
  `_build_collectionpage_jsonld_vals`, `_build_listitem_jsonld_vals`,
  `_build_breadcrumb_jsonld`, `_render_jsonld` and the JSON serialization are the
  `website` mixin's or the caller's. `preparePartnerJsonldVals` assembles one
  dictionary; the graph and the breadcrumb conversion are not ported.
- **Controller.** Routing, `_unslug`/`_slug`, `exists`, the
  `website.group_website_restricted_editor` group check, the sudo browse,
  `request.render`, `request.redirect`, `request.not_found` and `_render_jsonld`
  are not ported; `decidePartnerDetail` returns the decision they would execute.
- **Views and translations.** `views/res_partner_views.xml`,
  `views/website_partner_templates.xml` (`partner_page`, `partner_detail`) and the
  `i18n/` files are QWeb and translation data.
- **Data loading.** Creating the two subtypes, publishing `base.main_partner` and the
  demo partners of `website_partner_demo.xml` are data writes.
- **SEO meta lookup.** `res.partner.get_website_meta_i18n_value` (stored translated
  meta fields, per-request cache, SQL) is not ported; only the user-to-partner
  delegation is.

## Intentional differences

- `partnerWebsiteUrl` returns null for a new record instead of leaving the super()
  value in the field; the caller keeps the inherited value.
- `partnerTrackingSubtype` returns a subtype xmlid or a fallback marker instead of
  recordsets.
- `getPartnerBreadcrumbItems` copies the inherited list instead of mutating it;
  Odoo's super() builds a fresh list, so the result is the same.
- `planPartnerJsonldAppend` returns the CollectionPage arguments instead of building
  the page, because that builder belongs to the `website` mixin.
- `delegateWebsiteMetaI18nValue` returns a request descriptor instead of calling the
  partner method.
- `decidePartnerDetail` returns a decision instead of performing HTTP.
