// Pure ports of Odoo 20 partner_autocomplete JavaScript helpers.

export function sanitizeVAT(value: unknown): string {
  return value ? String(value).replace(/[^A-Za-z0-9]/g, '') : '';
}

export const sanitizeVat = sanitizeVAT;

export const GST_PATTERNS: RegExp[] = [
  /\d{2}[a-zA-Z]{5}\d{4}[a-zA-Z][1-9A-Za-z][Zz1-9A-Ja-j][0-9a-zA-Z]/,
  /\d{4}[A-Z]{3}\d{5}[UO]N[A-Z0-9]/,
  /\d{4}[A-Z]{3}\d{5}[A-Z]{3}/,
  /\d{4}[a-zA-Z]{3}\d{5}NR[0-9a-zA-Z]/,
  /\d{2}[a-zA-Z]{4}[a-zA-Z0-9]\d{4}[a-zA-Z][1-9A-Za-z][DK][0-9a-zA-Z]/,
  /\d{2}[a-zA-Z]{5}\d{4}[a-zA-Z][1-9A-Za-z]C[0-9a-zA-Z]/,
];

export function isGSTNumber(value: unknown): boolean {
  if (!value) return false;
  const v = String(value);
  if (v.length !== 15) return false;
  return GST_PATTERNS.some((re) => re.test(v));
}

export function validateSearchTerm(request: unknown): boolean {
  return Boolean(request) && String(request).length > 2;
}

export function removeUselessFields(
  company: Record<string, unknown>,
  fieldsToKeep: string[],
): Record<string, unknown> {
  const keep = new Set(fieldsToKeep);
  for (const field in company) {
    if (!keep.has(field)) {
      delete company[field];
    }
  }
  return company;
}

export interface Suggestion {
  city?: string;
  city_id?: { display_name?: string };
  country_id?: { display_name?: string };
  description?: string;
  query?: string;
  [key: string]: unknown;
}

export function buildSuggestionDescription(suggestion: Suggestion, queryCountryId: number): string {
  let description = '';
  if (suggestion.city || suggestion.city_id) {
    description += suggestion.city || suggestion.city_id?.display_name || '';
  }
  if (queryCountryId === 0 && suggestion.country_id && suggestion.country_id.display_name) {
    description += ', ' + suggestion.country_id.display_name;
  }
  return description;
}

export function prepareSuggestion(
  suggestion: Suggestion,
  value: string,
  queryCountryId: number,
): Suggestion {
  suggestion.query = value;
  suggestion.description = buildSuggestionDescription(suggestion, queryCountryId);
  return suggestion;
}

export function prepareSuggestions(
  suggestions: Suggestion[],
  value: string,
  queryCountryId: number,
): Suggestion[] {
  return suggestions.map((s) => prepareSuggestion(s, value, queryCountryId));
}

export function shouldSkipNoResultsSearch(
  fieldName: string,
  value: string,
  lastNoResultsQuery: string | null,
): boolean {
  return fieldName === 'name' && !!lastNoResultsQuery && value.startsWith(lastNoResultsQuery);
}

export type EnrichMethod = { method: 'gst' | 'duns'; args: unknown[] };

export function getEnrichMethod(company: { query?: unknown; duns?: unknown }): EnrichMethod {
  if (isGSTNumber(company.query)) {
    return { method: 'gst', args: [company.query] };
  }
  return { method: 'duns', args: [company.duns] };
}

export function enrichCompanyMethod(company: { query?: unknown; duns?: unknown }): EnrichMethod {
  return getEnrichMethod(company);
}

export function getSearchConfig(
  fieldName: string,
  request: unknown,
  defaultCountryId: number,
  shouldSearchWorldwide: boolean,
): { isValid: boolean; countryId: number } {
  let countryId = shouldSearchWorldwide ? 0 : defaultCountryId;
  const rules: Record<string, { isValid: boolean; countryId: number }> = {
    DUNS: { isValid: Boolean(request) && String(request).length === 9, countryId: 0 },
    BE_EN: { isValid: Boolean(request) && String(request).length >= 10, countryId },
    FR_SIRET: { isValid: Boolean(request) && String(request).length >= 14, countryId },
    FR_SIREN: { isValid: Boolean(request) && String(request).length >= 9, countryId },
  };
  if (rules[fieldName]) {
    return rules[fieldName];
  }
  return { isValid: validateSearchTerm(request), countryId };
}

export function shouldTriggerCompanyEnrich(sessionIapCompanyEnrich: unknown): boolean {
  return Boolean(sessionIapCompanyEnrich);
}

// aliases
export const isGst = isGSTNumber;
