// Pure ports of Odoo 20 partner_autocomplete res.partner / res.company helpers.

export type FieldToCheck = { kind: 'duns' | 'identifier' | 'domain'; value: unknown };

export function getFieldToCheck(
  input: {
    additionalIdentifiers?: Record<string, unknown> | null;
    vat?: unknown;
    partnerDomain?: unknown;
  },
  identifierFields: string[] = [],
): FieldToCheck | null {
  const identifiers = (input.additionalIdentifiers || {}) as Record<string, unknown>;
  if (identifiers.DUNS) {
    return { kind: 'duns', value: identifiers.DUNS };
  }
  for (const fieldName of identifierFields) {
    if (fieldName === 'vat' && input.vat && input.vat !== '/') {
      return { kind: 'identifier', value: input.vat };
    }
    const value = identifiers[fieldName];
    if (value) {
      return { kind: 'identifier', value };
    }
  }
  if (input.partnerDomain) {
    return { kind: 'domain', value: input.partnerDomain };
  }
  return null;
}

export function getAutocompleteMethod(fieldName: string): 'name' | 'duns' | 'vat' {
  switch (fieldName) {
    case 'name':
      return 'name';
    case 'duns':
      return 'duns';
    default:
      return 'vat';
  }
}

export function autocompleteByField(fieldName: string): 'name' | 'duns' | 'vat' {
  return getAutocompleteMethod(fieldName);
}

export function extractM2oIds(
  iapData: Record<string, unknown> | null | undefined,
  m2oFields: string[],
): Record<string, unknown> {
  const data = iapData || {};
  const extracted: Record<string, unknown> = {};
  for (const field of m2oFields) {
    const relation = data[field];
    if (relation && typeof relation === 'object' && !Array.isArray(relation)) {
      extracted[field] = (relation as Record<string, unknown>).id ?? false;
    }
  }
  return extracted;
}

export function enrichExtractM2oId(
  iapData: Record<string, unknown> | null | undefined,
  m2oFields: string[],
): Record<string, unknown> {
  return extractM2oIds(iapData, m2oFields);
}

export type EnrichedResponse = Record<string, unknown>;

export function processEnrichedResponse(
  response: Record<string, unknown> | null | undefined,
  error: unknown,
  formatDataCompany: (d: unknown) => unknown = (d) => d,
): EnrichedResponse {
  let result: EnrichedResponse = {};
  const payload = response as Record<string, unknown> | null | undefined;
  if (payload?.data) {
    result = { ...(formatDataCompany(payload.data) as object) } as EnrichedResponse;
  }
  if (payload?.credit_error) {
    result = { ...result, error: true, error_message: 'Insufficient Credit' };
  } else if (payload?.error) {
    result = {
      ...result,
      error: true,
      error_message: 'Unable to enrich company (no credit was consumed).',
    };
  } else if (error) {
    result = { ...result, error: true, error_message: error };
  }
  return result;
}

// aliases
export const get_field_to_check = getFieldToCheck;
export const _get_field_to_check = getFieldToCheck;
export const _process_enriched_response = processEnrichedResponse;
export const _enrich_extract_m2o_id = extractM2oIds;
export const _extract_m2o_id = extractM2oIds;
