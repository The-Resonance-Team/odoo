# Website HR recruitment

## Scope

Odoo 20 `website_hr_recruitment` extends `hr.job`, `hr.applicant`,
`hr.department`, `hr.recruitment.source`, `website.published.multi.mixin`
and `website` with the online jobs pages: a published job has a website URL
and a JobPosting structured-data block, the public applicant form selects a
recruitment stage, and the website search indexes jobs.

This slice ports the pure, DB-free decisions into
`packages/addon-website-hr-recruitment`: one root entry point,
`packages/addon-website-hr-recruitment/index.ts`, with `lib/` private. Tests
import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-website-hr-recruitment` sits in tier 4,
above `addon-hr-recruitment` (tier 3), so a lower tier never imports it.

The `addon-website` peer is not present on this wave base, so the two Odoo
URL helpers the addon calls are ported locally in `lib/odoo-url.ts`:
`urljoin` from `odoo/tools/urls.py:20-90` and the patched werkzeug
`url_encode` from `odoo/_monkeypatches/werkzeug.py:465-490,586-591`.

Odoo references are to the pinned `odoo-old` 20.0 checkout
(`addons/website_hr_recruitment/` unless stated otherwise).

"Ported" means the pure body is in `addon-website-hr-recruitment` and
unit-tested; it does not mean the ORM wiring is ported.

## Method mapping

### `hr.job` (`models/hr_job.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_default_website_description` | `:20-22` | none | **Out of scope**: QWeb template render. |
| `_get_default_website_rating` | `:24-26` | none | **Out of scope**: QWeb template render. |
| `_get_default_job_details` | `:28-37` | `DEFAULT_JOB_DETAILS` | **Ported** as the exact HTML constant, including the source indentation Python keeps in the string. |
| `description` default | `:39-53` | `DEFAULT_JOB_DESCRIPTION` | **Ported** as the exact HTML constant. |
| `website_published`, `website_description`, `website_rating`, `job_details`, `full_url` fields | `:54-71` | none | **Out of scope**: field and storage definitions; the `full_url` compute is ported below. |
| `_compute_full_url` | `:73-76` | `computeFullUrl` | **Ported**: `url_join(base_url, website_url or '/jobs')`, verified for a job URL, the listing fallback and a base sub-path. The join is `urlJoin` (`odoo/tools/urls.py:20-90`). |
| `_onchange_website_published` | `:78-83` | `computeIsPublishedFromWebsitePublished` | **Ported**: `is_published` mirrors `website_published`. |
| `_compute_website_url` | `:85-91` | `computeWebsiteUrl` | **Ported**: a saved record gives `/jobs/<slug>`, a newId record returns null to keep the super value. The slug itself stays in the caller (`ir.http._slug`). |
| `get_backend_menu_id` | `:93-94` | none | **Out of scope**: ORM xmlid/menu lookup. |
| `action_archive` | `:96-98` | `planJobArchiveWrite` | **Ported** as the write plan: the active jobs' ids and `{website_published: false, publish_on: false}`; the archive itself is the super method. |
| `_search_get_detail` | `:100-150` | `buildJobSearchDetail`, `websiteDomain` | **Ported**: the base website domain, country (sudo + published reinforcement for non-recruiters), department/office/employee-type filters with their "unset" flags, search/fetch fields, mapping, icon, group name and sequence. The search execution, `has_group` and translations are caller inputs. |
| `_search_render_results` | `:152-164` | `renderJobSearchResults`, `computeAddressLabel` | **Ported**: the city/state/country label only when the job has an address; the browse and sudo stay in the caller. |
| `_get_breadcrumb_items` | `:166-171` | `getBreadcrumbItems` | **Ported**: always appends Jobs, a detail page appends the job. |
| `_prepare_jsonld_vals` | `:173-236` | `prepareJobPostingJsonld`, `employmentTypeForContract`, `buildPostalAddressJsonld`, `toIsoDatetime` | **Ported**: the null guards, JobPosting values, date/openings/contract/department/identifier values, remote location requirements and the local address with the company-country fallback. `text_from_html` is an input (HTML parsing is website core, `addons/website/tools.py:70-95`); the postal-address and ISO date serializers are ported from `addons/website/models/mixins.py:428-465`. |
| `_get_jsonld_dict` | `:238-247` | `getJobJsonldDict` | **Ported**: detail pages add the job schema when present; listing pages with records add the collection page. The collection page values are built by the caller (website mixin). |

### `hr.applicant` (`models/hr_applicant.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `get_base_url` | `:10-14` | `computeApplicantBaseUrl` | **Ported**: the job base URL wins, else the super value. |
| `website_form_input_filter` | `:16-30` | `filterWebsiteFormInput`, `selectRecruitmentStage` | **Ported**: a `partner_id` drops `email_from`/`partner_phone`, a closed job is refused with the exact UserError message, and an open job gets the first non-folded stage that is generic or linked to it. The ORM search and the mutation are the caller; the port returns a copy or the error. |

### `hr.department` (`models/hr_department.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `display_name` `compute_sudo=True` | `:7-10` | none | **Out of scope**: field access flag and storage. |

### `hr.recruitment.source` (`models/hr_recruitment_source.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `url` field | `:12` | none | **Out of scope**: field storage. |
| `_compute_url` | `:14-24` | `computeTrackerUrl`, `urlEncode`, `urlJoin` | **Ported**: the job website URL plus campaign/medium/source query values joined to the base URL. The UTM record lookups are inputs. `urlEncode` follows Odoo's werkzeug patch: null values are omitted and values are quote_plus encoded (`Space -> +`, `/ -> %2F`). |

### `website.published.multi.mixin` (`models/website_published_multi_mixin.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `open_website_url` | `:11-20` | `planOpenWebsiteUrl` | **Ported** as a decision: for an `hr.job` without a website, the first website of its company opens the client action, and no website raises the exact UserError; every other case falls back to the mixin. The search and client action stay in the caller. |

### `website` (`models/website.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `get_suggested_controllers` | `:10-13` | `appendJobsSuggestedController` | **Ported**: appends the Jobs controller tuple. |
| `_get_search_scopes` | `:15-19` | `getSearchScopes` | **Ported**: adds the jobs scope. |
| `_search_get_details` | `:21-25` | `appendJobSearchDetail`, `shouldAppendJobSearchDetail` | **Ported**: appends the job detail for `jobs`, `hr_job` and `all`. |

### Controllers (`controllers/main.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `jobs` route and rendering | `:22-163` | none | **Out of scope**: HTTP controller, ORM searches, pager and rendering. |
| `jobs` filter helpers (`job_filtering_condition`, `compute_filter_selection_counters`, `get_filter_snippets_display_values`, `to_int`) | `:33-105` | none | **Out of scope** as controller code; they are pure and could be a later slice. |
| `sitemap_jobs`, `sitemap_jobs_detail` | `:18-20`, `:173-177` | none | **Out of scope**: controller sitemap generators. |
| `jobs_add`, `jobs_detail`, `job`, `jobs_apply` | `:165-203` | none | **Out of scope**: routes, ORM create/search, redirects and rendering. |
| `extract_data` | `:205-216` | none | **Out of scope**: website form extraction in the controller. |
| `_should_log_authenticate_message` | `:218-221` | none | **Out of scope**: request/session logging. |

### Views, data, security and assets

| Odoo 20 item | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| Templates, snippet filters, config and demo data, security, static assets | `views/`, `data/`, `security/`, `static/` | none | **Out of scope**: XML data, QWeb templates, ACLs and frontend assets. |

## Verified versus unknown

- **Verified**: every ported value is transcribed from the pinned Odoo source
  and unit-tested. The addon's own Odoo tests are tours and HTTP tests
  (`tests/test_website_hr_recruitment.py`,
  `tests/test_website_hr_recruitment_technical_page.py`); none covers the
  computes above, so expected values come from the source.
- **Unknown**: the stage search order tie-break in
  `selectRecruitmentStage` (PostgreSQL does not define it; the port keeps the
  caller's order), and the exact `website_url`/`website_id` fallbacks of
  `get_base_url`, which remain caller inputs.
- **Inputs**: `text_from_html`, the collection-page JSON-LD values, slugs,
  translations, `has_group`, UTM records and website records are caller
  inputs; they are website/mail/ORM machinery, not this addon's behavior.
