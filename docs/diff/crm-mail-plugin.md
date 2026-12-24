# CRM mail plugin

## Scope

Odoo 20 `crm_mail_plugin` is the auto-installed bridge between `crm` and
`mail_plugin`. It extends `mail_plugin`'s `MailPluginController` so the mail
plugin addin can search leads, show a contact's leads, expose `crm.lead` in the
access and translation whitelists, create a lead from an email and format a lead
for the addin. The Python side is one file, `controllers/mail_plugin.py`
(156 lines); the rest of the addon is two translation XML files and `i18n/`.

This slice adds the pure behavior in `packages/addon-crm-mail-plugin`: one root
entry point, `packages/addon-crm-mail-plugin/index.ts`, with `lib/` private.
Tests import only that root file. Storage-backed behavior is not ported; the
Gaps section lists it.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-crm-mail-plugin` sits in tier 4, above `addon-crm` (tier 3) and
`addon-mail` (tier 2), matching the `crm_mail_plugin` manifest dependencies
`crm` and `mail_plugin`. The package imports no addon today because its
functions take plain values.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/crm_mail_plugin/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-crm-mail-plugin` and unit-tested; it
does not mean the ORM wiring, the controller, the translations or the DML around
it is ported.

## Method mapping

### `MailPluginController` (`controllers/mail_plugin.py`)

| Odoo 20 method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_search_records` | `17-22` | `planSearchRecords`, `buildLeadNameSearchDomain` | **Ported**, verified in `tests/search.test.ts`: a `crm.lead` search plans the `name ilike` domain with the lead order and limit; any other model plans the parent fallback. `Domain.OR` simplification is kept (one term is the condition, no term is an OR with no operand, Odoo's FALSE). The parent term filter (`len >= 3`) and the ORM search are the caller's. |
| `_search_and_format_leads` | `24-41` | `formatLeadSearchResult`, `LEAD_SEARCH_ORDER`, `LEAD_SEARCH_LIMIT` | **Partially ported**, verified: the order `probability ASC, priority ASC, create_date DESC`, the default limit 30, and the `(formatted page, total count)` tuple are reproduced from already-fetched records. `search_count` and `search` are ORM calls and stay in the caller. |
| `_get_contact_data` | `43-74` | `buildContactLeadDomain`, `computeContactLeadValues` | **Ported for the pure part**, verified in `tests/contact.test.ts` and against Odoo's `test_get_contact_data`: no create access adds no key; a partner searches `partner_id = id` OR its normalized (else raw) email; without a partner the normalized (else raw) email is searched; nothing to search on adds `leads: []` without `lead_count`; otherwise the page and count are added. The base mail_plugin values, `email_normalize`, `has_access` and the lead search are the caller's. |
| `_mail_models_access_whitelist` | `76-80` | `appendCrmLeadAccess` | **Ported**, verified in `tests/whitelists.test.ts`: `crm.lead` is appended only with the access right, and the parent list is unchanged (and not mutated) otherwise. The `crm.lead.has_access(access)` check is the caller's. |
| `_translation_modules_whitelist` | `82-86` | `appendCrmMailPluginTranslations` | **Ported**, verified in `tests/whitelists.test.ts`: `crm_mail_plugin` is appended only when the user can create leads. The access check and the translation loading are the caller's. |
| `crm_lead_create` | `88-118` | `planLeadCreatePartner`, `computeLeadCreateValues`, `computeLeadAttachmentValues`, `computeLeadCreateResponse` | **Partially ported**, verified in `tests/lead-create.test.ts`: the partner branch (explicit partner must exist, else `partner_not_found`; without id search-or-create), the create values (`name` from the plain subject, `partner_id`, `description` from the body), attachment values (empty filename becomes `attachment`, raw content, `res_model`/`res_id` of the lead) and the response (formatted lead plus `partner_id` and `partner_image`). The route, `browse/exists`, `with_company`, `create`, `html2plaintext`, `image_data_uri` and `ir.attachment` storage are gaps. |
| `_format_lead` | `120-156` | `formatLead`, `computeUsesRecurringRevenue`, `computeRevenuesDescription` | **Ported for the pure part**, verified in `tests/lead-format.test.ts`: the recurring branch needs the user group, a truthy recurring revenue and a plan; the recurring and simple English msgids render expected revenue, recurring revenue, plan and probability; id and name are carried. `formatLang`, the `_()` translation and `image_data_uri` are the caller's. |

### Module metadata and assets

| Odoo 20 item | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `__manifest__.py` (depends `crm`, `mail_plugin`; auto-install) | manifest | none | **Out of scope**: module metadata; the dependency depth is reflected in the tier. |
| `static/src/to_translate/translations_gmail.xml`, `translations_outlook.xml` | assets | none | **Out of scope**: translation term lists for the external addin. |
| `i18n/*.po`, `crm_mail_plugin.pot` | i18n | none | **Gap**: translations are not ported; the English msgids are rendered. |

## Verified versus unknown

**Verified** by `packages/addon-crm-mail-plugin/tests/` (44 tests across six
files: `search.test.ts`, `contact.test.ts`, `whitelists.test.ts`,
`lead-create.test.ts`, `lead-format.test.ts`, `domain.test.ts`): the listed
pure cases of the search plan and name domain, the contact lead domain and its
section keys, both whitelists, the partner plan, create values, attachment
values, response values, the recurring branch and the two revenue descriptions.
Expected values are transcribed from the Odoo source; the contact cases follow
`addons/crm_mail_plugin/tests/test_crm_mail_plugin.py`. No differential run
against a live Odoo is included in this slice.

**Unknown**: ORM search/search_count results, `ilike` case and accent behavior
and PostgreSQL collation, access-right matrices, `email_normalize` edge cases,
`html2plaintext` output, `formatLang` output for every language and currency,
translated descriptions in other languages, `image_data_uri` output,
attachment storage, `with_company` company selection, JSON-RPC serialization
of the returned ids, and the addin UI that consumes these endpoints.

## Gaps

- **Controller and routes**: the `MailPluginController` inheritance and the
  `/mail_plugin/lead/create` JSON-RPC route (`auth='outlook'`, CORS) are not
  ported; no HTTP layer is part of this slice.
- **mail_plugin base addon**: `_search_records`, `_get_contact_data`,
  `_get_partner_values`, `_mail_models_access_whitelist`,
  `_translation_modules_whitelist` and `_search_or_create_partner` live in
  `addons/mail_plugin/controllers/mail_plugin.py`, which has no ported package
  yet. The port takes their values as inputs.
- **ORM and storage**: `res.partner.browse(id).exists()`, `crm.lead.create`,
  `crm.lead.search`/`search_count`, `with_company`, `has_access` and
  `ir.attachment.create` are not ported.
- **Conversions and formatting**: `html2plaintext`, `email_normalize`,
  `formatLang` (with the company currency and language) and `image_data_uri`
  stay in the caller; the plain inputs and outputs are taken as strings.
- **Translations**: the `_()` calls and the `i18n/` files are not ported; the
  English msgid text is rendered.
- **Multi-company**: `Lead.with_company(partner.company_id)` and Odoo's
  `test_crm_lead_create_multi_company` assert ORM/storage behavior, which is
  not pure and is not ported.

## Intentional differences

- Odoo record ids are `bigint` here; Odoo's empty recordset is `null`.
- Domains are a tagged tree (`CrmLeadDomain`), not an ORM `Domain`;
  `Domain.OR` flattening and the empty OR (FALSE) are preserved.
- The probability placeholder uses Python-like float text (`50` renders as
  `50.0`); exponent notation can differ (`1e-07` against `1e-7`), so
  `probabilityText` lets the caller pass the exact text.
- Money is an already-formatted string; the recurring revenue falls back to the
  plain number when no formatted value is given.
- The contact extension returns only the `leads`/`lead_count` keys; merging
  them into the base contact values is the caller's.
- The whitelist helpers return the parent list unchanged when the condition is
  false and a new list when they append.
