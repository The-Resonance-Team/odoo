// Public entry point: pure ports of Odoo 20 partner_autocomplete behavior.
// Implementation lives in lib/ and is private (packages/README.md). ORM wiring,
// HTTP, controllers, views, assets and DML are not ported; docs/diff/partner_autocomplete.md
// maps every method to ported, gap or out of scope.

export { MAIL_PROVIDERS } from './lib/partner-domain';

export type { ViesResult } from './lib/vies';
export { parseViesResult, parseViesAutocomplete, _parse_vies } from './lib/vies';

export type { FieldToCheck, EnrichedResponse } from './lib/enrich';
export {
  getFieldToCheck,
  get_field_to_check,
  _get_field_to_check,
  getAutocompleteMethod,
  autocompleteByField,
  extractM2oIds,
  enrichExtractM2oId,
  _enrich_extract_m2o_id,
  _extract_m2o_id,
  processEnrichedResponse,
  _process_enriched_response,
} from './lib/enrich';

export {
  sanitizeVAT,
  sanitizeVat,
  sanitizeVat as sanitizeVatAlias,
  GST_PATTERNS,
  isGSTNumber,
  validateSearchTerm,
  removeUselessFields,
  buildSuggestionDescription,
  prepareSuggestion,
  prepareSuggestions,
  shouldSkipNoResultsSearch,
  getEnrichMethod,
  enrichCompanyMethod,
  getSearchConfig,
  shouldTriggerCompanyEnrich,
} from './lib/js-helpers';

export type { Suggestion, EnrichMethod } from './lib/js-helpers';

export {
  emailDomainExtract,
  urlDomainExtract,
  getPartnerDomain,
  get_partner_domain,
  extractPartnerDomain,
} from './lib/partner-domain.extract';

export type { PartnerDomainInput } from './lib/partner-domain.extract';
