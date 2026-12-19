# Website payment

## Scope

Odoo 20 `website_payment` is a bridge module that adds multi-website support to
payment providers. It inherits `payment.provider`, `res.config.settings` and the
payment portal controllers, adds one field and a handful of overrides, and ships
a snippet frontend. The rewrite adds `packages/addon-website-payment`: one root
entry point, `packages/addon-website-payment/index.ts`, with `lib/` private and
tests importing only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-website-payment` sits in tier 6, the highest tier, because the
`website`, `payment` and `portal` addons it bridges are not part of this
worktree and it imports no package.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_payment/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-website-payment` and unit-tested; it
does not mean the ORM wiring, views, data, controllers or frontend assets around
it are ported. The only Odoo test of the module is the technical-page route
test, so most expectations are transcribed from the source; no Odoo test
covers these overrides.

## Method mapping

### `payment.provider` (`models/payment_provider.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `website_id` field | `15-20` | none | **Out of scope**: storage; `check_company`, `copy=False` and `ondelete="restrict"` are schema/ORM behavior. |
| `_find_available_providers` | `22-48` | `filterProvidersForWebsite` | **Ported** for the website criterion: only when `website_id` is truthy, keep a provider without a website or on that website, and log the dropped ones in the report as unavailable for the `incompatible_website` reason. The base criteria are addon-payment's; the caller passes their result. Derived from the source. |
| `get_base_url` | `50-59` | `resolveBaseUrl`, `iriToUri` | **Ported** for the decision: a request url root wins over the super value unless `cron_id` is set, and the url root is converted from an IRI to a URI. The super value is the caller's. Derived from the source. |
| `copy` | `61-71` | `planWebsiteIdCopy` | **Ported** as a plan: no propagation when `default` contains `website_id`; otherwise each copy inherits the source website when the source has one and the source company is the copy company or one of its ancestors (`copy.company_id.parent_ids`). The writes are the caller's. Derived from the source. |

### `res.config.settings` (`models/res_config_settings.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_installed_provider_id` | `12-14` | none | **No behavior**: the override only calls `super()`. |
| `_get_installed_providers_domain` | `16-22` | `installedProvidersWebsiteDomain`, `websiteIdDomain`, `andDomains` | **Ported**: `Domain.AND` of the super domain and `['|', ('website_id', '=', False), ('website_id', '=', self.website_id.id)]`. The super domain (installed module and company) is addon-payment's and is supplied by the caller; an empty website recordset gives `False`, kept as `false`. |
| `action_w_payment_start_payment_onboarding` | `27-29` | none | **Out of scope**: `env.ref` menu lookup and the company onboarding action. |

### Payment portal (`controllers/payment.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `payment_pay` | `10-13` | `withWebsiteId` | **Ported** as the context builder: the current `website_id` is forwarded to the super call. The route and controller are out of scope. |
| `payment_method` | `15-18` | `withWebsiteId` | **Ported** as the context builder, as above. |

### Payment snippet (`controllers/portal.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `PaymentPortal.get_supported_payment_methods` | `15-64` | `castAsInt`, `expandPrimaryPaymentMethods`, `sortPaymentMethodsByDisplayOrder`, `deduplicatePaymentMethodsByCode`, `selectSupportedPaymentMethods`, `supportedPaymentMethodsCacheControl` | **Ported** for the decisions: cast the limit (`payment/controllers/portal.py:515-527`), expand active primary methods to their active brands or themselves, sort by display order and deduplicate by code (`payment/models/payment_method.py:222-247, 263-273`), take `[:limit]` with Python slice semantics, and `no-cache` for internal users versus the 7-day public cache. **Gap**: the image URL (`website.image_url` with the `write_date` hash) and the JSON response. **Out of scope**: the route, the sudo provider search and the website user context. |
| `PortalAccount._invoice_get_page_view_values` | `67-70` | `withWebsiteId` | **Ported** as the context builder. |

### Tests (`tests/test_website_payment_technical_page.py`)

| Odoo 20 test | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `test_load_website_payment_technical_pages` | whole file | none | **Out of scope**: route validation of `/payment/status`. |

### Data, views, i18n and static assets

| Odoo 20 files | Status and evidence |
| --- | --- |
| `views/`, `i18n/`, `static/` | **Out of scope**: XML views and data, translations and the snippet JavaScript. |

## Intentional differences

- Methods become camelCase functions; Odoo recordsets become plain records,
  and ids are numbers with `null` for an unset value (Odoo's `False`).
- `filterProvidersForWebsite` receives the already base-filtered provider list
  and returns a plain array. The report is the minimal providers section of
  Odoo's availability report (a `Map` keyed by record); the full
  `add_to_report` lives in addon-payment.
- `andDomains` returns Odoo prefix-notation arrays and keeps
  `Domain.AND`'s serialization order: nested ANDs are flattened and TRUE
  domains dropped.
- `iriToUri` ports werkzeug 3.x per-component quoting and netloc rebuilding.
  IDNA is approximated by lowercasing each label and encoding it with RFC 3492
  punycode, without the IDNA2003 nameprep mapping: characters that nameprep
  maps or rejects (for example `ß` to `ss`) differ.
- `withWebsiteId` raises a `TypeError` when `website_id` is already present,
  like Python's duplicate keyword argument error.
- `castAsInt` preserves Python `int()` for ASCII digits and underscores but
  not for Unicode decimal digits, and loses precision beyond
  `Number.MAX_SAFE_INTEGER`.
- `selectSupportedPaymentMethods` returns the selected `payment.method`
  records; the caller maps them to `{name, image_url}`.

## Unknown

- The exact werkzeug version Odoo 20 runs at the pin; the IRI conversion was
  ported against werkzeug 3.x.
- The exact `image_url` output and the JSON response shape of the snippet.
- How the website recordset is resolved in the controllers (`env.website`),
  and the super `_get_installed_providers_domain` value: both are
  caller-supplied.
