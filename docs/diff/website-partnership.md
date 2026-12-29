# Website partnership

## Scope

Odoo 20 `website_partnership` publishes partners (`res.partner`) that have a
grade on the website: the `/partners` list with grade filters, search and
pagination, and the partner detail page extension. The Python side is one
controller and two small model extensions; the rest is QWeb, assets and a
browser tour.

The addon declares no storage of its own. `res.partner.grade` storage lives in
`packages/pkg-db/prisma/models/partnership/partnership.prisma` and the
`website_partner` partner columns in
`packages/pkg-db/prisma/models/website_partner/sidecars.prisma`; storage is not
behavior. This slice adds the pure behavior in
`packages/addon-website-partnership`: one root entry point,
`packages/addon-website-partnership/index.ts`, with `lib/` private. Tests
import only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-website-partnership` sits in tier 1 (the lowest), because it imports no
workspace package. The Odoo manifest depends on `partnership` and
`website_partner`, but neither has a rewrite package yet, so there is no
higher-tier port to import. If one is added later, move this package above it.

Out of scope: views and QWeb rendering, assets, i18n, security, demo data,
controllers and routes, and ORM/DML.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_partnership/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-website-partnership` and unit-tested;
it does not mean the ORM wiring, searches, writes or translations around it are
ported. Odoo 20's `website_partnership` has no `tests/` directory: its only
test is the browser tour `static/tests/tours/publish.js`, so no Odoo Python
test is cited as evidence.

## Method mapping

### `WebsitePartnership` controller (`controllers/main.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_references_per_page = 40` | `14` | `REFERENCES_PER_PAGE` | **Ported, verified**: `tests/partners-filters.test.ts` asserts 40. |
| `_get_grades` | `16-34` | `gradeFilters` | **Ported, verified**: after the caller's `_read_group(grade_domain, ["grade_id"], ["__count"], order="grade_id")`, the all entry sums the counts and is active only for `None`, and each group keeps its count, display name and id-active flag. The `res.partner` read group is the caller. |
| grade label in the filter templates | `views/website_partnership_templates.xml:55-56` | `gradeFilterLabel` | **Ported, verified**: the `(0, "")` entry shows the caller's "All Categories" label, any other entry its display name. |
| `_get_partners` | `36-41` | `partnerSearchWindow` | **Ported, verified** for the search arguments: the method defaults (20 per page, empty order) become `{offset, limit, order}`; the `sudo().search` is the caller. |
| `_get_base_partner_domain` | `43-58` | `basePartnerFilterPlan` | **Ported, verified** as named conditions: the three always-applied leaves, the `grade_id.website_published` leaf for users without the restricted-editor group, the `ilike` OR group when the search setting is active and the search is truthy, and the `is_company` leaf. Building the ORM `Domain` is the caller. An empty searched-field list is kept because `Domain.OR([])` is FALSE. |
| `_get_partners_detail_values` | `60-64` | `requestedGradeId` | **Ported, verified** for the `grade_id` post parsing: a falsy value requests nothing, otherwise `int(grade_id)`. The `browse(...).exists()` and the `current_grade` value update are the caller. Odoo raises `ValueError` on a non-integer; the port returns null. |
| search fields tuple | `69` | `PARTNER_SEARCH_FIELDS` | **Ported, verified**: `('name', 'website_description')`. |
| `_get_partners_values`, pager section | `77-86` | `partnersPagerPlan` | **Ported, verified**: the grade page URL (`/partners/grade/<slug>` or `/partners`), the search URL argument, `step=references_per_page` and `scope=7`. `website.pager` itself (page clamping, offset, page links) is the website addon's and is the caller's. |
| `_get_partners_values`, keep URL | `90-93` (used at `templates:52,174`) | `keepPartnersUrl` | **Ported, verified** for the QueryURL subset this addon uses: a truthy grade becomes `/grade/<int id or slug>`, a truthy search becomes `?search=<quote_plus>`. QueryURL's other features and `ir.http._slug` are the caller's. |
| `_get_partners_values`, values dict | `95-104` | none | **Out of scope**: assembling recordsets, the pager dict and template values is controller wiring; the individual decisions above are ported. |
| `partners` route | `106-120` | none | **Out of scope**: the HTTP route, auth/website flags, translation and rendering. It passes `_references_per_page` to `_get_partners_values`, covered by `REFERENCES_PER_PAGE`. |

### `res.partner.grade` (`models/res_partner_grade.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_inherit = ['res.partner.grade', 'website.published.mixin']` | `6-8` | none | **Gap**: `pkg-db`'s `ResPartnerGrade` has no `is_published` or `website_url` columns, so the `website.published.mixin` storage is not declared. The base grade fields are in `partnership.prisma`. |
| `_compute_website_url` | `10-13` | `gradeWebsiteUrl` | **Ported, verified**: `/partners/grade/<slug>`. The slug service and the `super()` compute are the caller. |
| `_default_is_published` | `15-16` | `DEFAULT_GRADE_IS_PUBLISHED` | **Ported, verified**: `true`. |

### `website` (`models/website.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `get_suggested_controllers` | `9-12` | `suggestedControllers` | **Ported, verified**: the parent list plus `("Partners", _url_for("/partners"), "website_partnership")`. `_url_for` and the translation are the caller's. |

### Templates and builder options

| Odoo 20 behavior | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| empty list messages | `templates:69-76` | `partnersEmptyState` | **Ported, verified**: `expanding` when there are no partners and no search, `no-results` when there are no partners but a search, `list` otherwise. |
| partner cards grouped by grade | `templates:77-80` | `groupPartnersByGrade` | **Ported, verified**: a stable sort by grade id and one header group per grade. |
| card image heights | `templates:91,215-231` | `PARTNER_IMAGE_FORMATS`, `partnerImageHeight`, `DEFAULT_PARTNER_IMAGE_HEIGHT` | **Ported, verified**: the base card is 208px; 1:1 is 300, 6:5 is 250 and 4:5 is 375, each tied to its view. |
| partner card and detail links | `templates:94,210` | `partnerDetailUrl` | **Ported, verified** for the exact QWeb output: `/partners/<slug>?` without a current grade and `/partners/<slug>?grade_id=<id>&` with one (QWeb formats `False` as the empty string). `slug` is the caller's. |
| back link on the partner page | `templates:133` | `backToPartnersUrl` | **Ported, verified**: `/partners` or `/partners/grade/<current grade slug>`. |
| contact details flag | `templates:131,197-200` | `partnerContactDetails` | **Ported, verified**: contact details show only on a customer page and only when the setting passes them in. |
| companies-only filter | `templates:203-206` | `companiesOnlyPartners` | **Ported, verified**: keeps `is_company` partners. |
| published-grade display | `templates:138` | none | **Out of scope**: a QWeb condition on the rendered grade. |
| search/categories templates and builder options | `templates:144-183`; `static/src/website_builder/website_partnership_option.xml:4-25`; `partner_page_option.xml:5-7` | `SETTINGS_VIEWS` | **Ported, verified** as the view xmlid map toggled by each option. The views, assets and selectors stay with the caller. |
| publish tour | `static/tests/tours/publish.js:10-67` | none | **Out of scope**: a browser tour of the publish button, driven by website UI and user groups. |
| page title | `templates:7`; `website.py:11` | `PARTNERS_PAGE_TITLE` | **Ported, verified**: `"Partners"` (English; translation is the caller's). |

## Verified versus unknown

**Verified** by `packages/addon-website-partnership/tests/` (41 tests across
four files): the controller constants, grade filter entries and active flags,
the all-categories label, every base filter branch (visitor, editor, search
setting on/off, empty search, empty field list, companies only)
(`partners-filters.test.ts`); keep URL grade forms and quote_plus escaping,
the exact card URL with its trailing `?`/`&`, the back link, grade grouping
(stable sort, headers), companies filtering, the empty states and grade id
parsing (`partners-urls.test.ts`); the settings view map, image format heights,
base height and contact-details flag (`settings.test.ts`); the grade website
URL and publish default, and the suggested controller append without mutating
the parent list (`grade.test.ts`). Expected values are transcribed from the
Odoo source; no differential run against a live Odoo is included.

**Unknown**: the ORM compute/store/`depends` wiring and recompute triggers;
`_read_group` ordering and grouping (the caller passes the groups); `ir.http._slug`
and `_unslug` generation; `website.pager` page clamping, offsets and links;
`is_view_active` resolution (True/False/None, and the caller passing booleans);
`has_group` resolution; the empty-recordset grade (the port models it as null);
multi-record recordsets and batching; translations (labels are English);
access rights; and everything in the out-of-scope list.

## Intentional differences

- Odoo's `False` is `false`/`null` in the port; recordsets become plain
  values (`grade.id`, a slug) and the request is never touched.
- `basePartnerFilterPlan` returns named conditions instead of an Odoo
  `Domain`; the AND/OR normalization of `odoo/orm/domains.py` is not ported.
- `requestedGradeId` returns null for a non-integer where Odoo's `int()` raises
  `ValueError`.
- `gradeFilters` takes a grade id or null; an empty grade recordset (whose
  `.id` is `False`) is not distinguished from `None`.
- `keepPartnersUrl` implements only the QueryURL arguments this addon uses, and
  its `quotePlus` mirrors Python's `urllib.parse.quote_plus`.
- `partnerDetailUrl` keeps QWeb's literal trailing `?` and `&`, which the
  templates produce.

Evidence: `odoo-old/addons/website_partnership/controllers/main.py`,
`odoo-old/addons/website_partnership/models/res_partner_grade.py`,
`odoo-old/addons/website_partnership/models/website.py`,
`odoo-old/addons/website_partnership/views/website_partnership_templates.xml`,
`odoo-old/addons/website_partnership/static/src/website_builder/`,
`odoo-old/addons/website_partnership/static/tests/tours/publish.js`,
`packages/pkg-db/prisma/models/partnership/`,
`packages/pkg-db/prisma/models/website_partner/sidecars.prisma` and the tests
under `packages/addon-website-partnership/tests/`.
