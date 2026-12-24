# Partner autocomplete

## Scope

Odoo 20 `partner_autocomplete` enriches partners/companies via IAP, provides
autocomplete widgets and company auto-enrichment. This slice ports the pure
behavior into `packages/addon-partner-autocomplete`: one root entry point,
`packages/addon-partner-autocomplete/index.ts`, with `lib/` private. ORM
wiring, HTTP, controllers, views, QWeb, assets, SQL and DML are not ported;
docs/diff/partner_autocomplete.md maps every method to ported, gap or out of
scope.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/partner_autocomplete/`). Line numbers are that
checkout's.

## Method mapping

### `res.partner` (`models/res_partner.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_iap_replace_location_codes` | 18-62 | none (DB search) | **Gap**: requires DB lookups; city collapse logic not ported. |
| `_iap_replace_industry_code` | 63-69 | none | **Gap**: env.ref lookup. |
| `_iap_replace_language_codes` | 70-79 | none | **Gap**: DB search. |
| `_format_data_company` | 81-86 | none | **Gap**: orchestrates DB transforms. |
| `autocomplete_by_field` | 88-96 | `getAutocompleteMethod` / `autocompleteByField` | **Ported**, verified for name/duns/vat dispatch. |
| `autocomplete_by_name` / `by_vat` / `by_duns` | 98-168 | none | **Gap**: HTTP/IAP + DB. |
| VIES branch of `autocomplete_by_vat` | 133-152 | `parseViesResult` | **Ported**, verified for address parsing and invalid names. |
| `_process_enriched_response` | 169-184 | `processEnrichedResponse` | **Ported** for the credit/error/transport-error decision; DB formatting stays with caller. Verified. |
| `_validate_partner_autocomplete_response` | 193-207 | none | **Gap**: requires VAT checks and identifier validation from base. |
| `enrich_by_*` | 209-236 | none | **Gap**: HTTP/IAP. |
| `_get_view` | 237-244 | none | **Out of scope**: view XML. |
| `enrich_company_message_post` | 246-274 | none | **Out of scope**: mail posting. |
| `action_enrich_partner` | 275-347 | none | **Gap**: ORM transaction/DML. |
| `_get_field_to_check` | 348-367 | `getFieldToCheck` | **Ported**, verified for duns/identifier/domain/none. |
| `_get_partner_domain` | 368-395 | `getPartnerDomain` | **Ported**, verified against test_extract_company_domain cases. |

### `res.company` (`models/res_company.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `create` | 18-26 | none | **Out of scope**: ORM. |
| `_get_view` | 28-35 | none | **Out of scope**: view XML. |
| `iap_enrich_auto` | 37-44 | none | **Gap**: ORM/env. |
| `_enrich` | 46-67 | none | **Gap**: ORM. |
| `_enrich_extract_m2o_id` | 69-76 | `extractM2oIds` | **Ported**, verified. |

### JavaScript (`static/src/js/`)

| Odoo 20 function | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `sanitizeVAT` | core.js:27-29 | `sanitizeVAT` | **Ported**, verified. |
| `isVATNumber` | core.js:31-45 | none | **Gap**: depends on jsvat library. |
| `isGSTNumber` | core.js:47-65 | `isGSTNumber` | **Ported**, verified. |
| `autocomplete` decision | core.js:66-86 | `shouldSkipNoResultsSearch` | **Ported** for the no-results prefix optimization; verified. |
| `enrichCompany` decision | core.js:88-97 | `getEnrichMethod` | **Ported**, verified. |
| `removeUselessFields` | core.js:99-107 | `removeUselessFields` | **Ported**, verified. |
| `getCreateData` | core.js:115-149 | none | **Gap**: async/ORM/notification. |
| `getSuggestions` description | core.js:151-199 | `buildSuggestionDescription`, `prepareSuggestions` | **Ported**, verified. |
| `notifyNoCredits` / `notifyAccountToken` | core.js:201-228 | none | **Out of scope**: UI. |
| `getSearchConfig` | additional_identifiers_list.js | `getSearchConfig` | **Ported**, verified. |
| `validateSearchTerm` | additional_identifiers_list.js | `validateSearchTerm` | **Ported**, verified. |
| `companyAutocompleteService` trigger | web_company_autocomplete.js | `shouldTriggerCompanyEnrich` | **Ported**, verified. |

## Gaps

- HTTP/IAP transport, ORM models, views, controllers, assets and QWeb are out of scope.
- `_validate_partner_autocomplete_response` (VAT/identifier validation) depends on base partner helpers not ported here.
- `_iap_replace_location_codes` and related DB transforms depend on recordsets.
- Async enrichment flow and notifications stay with callers.
