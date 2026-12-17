// Pure ports of the res.partner routing identifier helpers of Odoo 20.
// Source: odoo-old/addons/account_edi_ubl_cii/models/res_partner.py
//   _compute_routing_identifier        :156-163
//   _inverse_routing_identifier        :165-174
//   _compute_available_routing_schemes :176-184
//   _validate_identifier_by_scheme     :211-224
//
// The fields, the base identifier validation and the writes are the caller's.

/** _compute_routing_identifier (res_partner.py:156-163): SCHEME:ENDPOINT or False. */
export function computeRoutingIdentifier(input: {
  readonly routingScheme?: string | null;
  readonly routingEndpoint?: string | null;
}): string | null {
  return input.routingScheme && input.routingEndpoint
    ? `${input.routingScheme}:${input.routingEndpoint}`
    : null;
}

export type InverseRoutingIdentifier =
  | {
      readonly ok: true;
      readonly routingScheme: string | null;
      readonly routingEndpoint: string | null;
    }
  | { readonly ok: false; readonly message: string };

/**
 * _inverse_routing_identifier (res_partner.py:165-174): a non-empty value
 * without a colon is an error; a scheme and endpoint are kept, anything else
 * clears both. The write is the caller's.
 */
export function inverseRoutingIdentifier(routingIdentifier: string): InverseRoutingIdentifier {
  const [scheme, endpoint] = splitOnce(routingIdentifier, ':');
  const separator = routingIdentifier.includes(':');
  if (routingIdentifier && !separator) {
    return { ok: false, message: "Routing identifier should be in the format 'SCHEME:ENDPOINT'." };
  }
  if (scheme && endpoint) {
    return { ok: true, routingScheme: scheme, routingEndpoint: endpoint };
  }
  return { ok: true, routingScheme: null, routingEndpoint: null };
}

function splitOnce(value: string, separator: string): [string, string] {
  const index = value.indexOf(separator);
  if (index === -1) {
    return [value, ''];
  }
  return [value.slice(0, index), value.slice(index + separator.length)];
}

/** _compute_available_routing_schemes (res_partner.py:176-184): deprecated schemes hidden unless selected. */
export function computeAvailableRoutingSchemes(input: {
  readonly selections: readonly (readonly [string, string])[];
  readonly deprecatedSchemes: ReadonlySet<string>;
  readonly currentScheme?: string | null;
}): string[] {
  return input.selections
    .map(([code]) => code)
    .filter((code) => !input.deprecatedSchemes.has(code) || code === input.currentScheme);
}

export interface PeppolEndpointInput {
  readonly scheme: string;
  readonly value: string;
  readonly electronicAddressSchemes: ReadonlySet<string>;
  readonly invalidChars: RegExp;
  /** Odoo's validation mode: keep the cleaned value, or null it. Error raising is the caller's. */
  readonly mode?: 'keep' | 'setnull';
}

export interface PeppolEndpointResult {
  readonly value: string | null;
  readonly valid: boolean;
}

/**
 * _validate_identifier_by_scheme (res_partner.py:211-224), Peppol part: for an
 * EAS scheme, invalid characters are stripped and the value must be 1 to 50
 * characters long. An invalid value is kept cleaned, or nulled in setnull mode;
 * the error message is the caller's.
 */
export function cleanPeppolRoutingEndpoint(input: PeppolEndpointInput): PeppolEndpointResult {
  if (!input.value || !input.electronicAddressSchemes.has(input.scheme)) {
    return { value: input.value, valid: true };
  }
  // Python's re has no lastIndex state: clone the pattern for each use.
  const stripPattern = new RegExp(
    input.invalidChars.source,
    input.invalidChars.flags.includes('g')
      ? input.invalidChars.flags
      : `${input.invalidChars.flags}g`,
  );
  const value = input.value.replace(stripPattern, '');
  if (new RegExp(input.invalidChars.source).test(value) || value.length < 1 || value.length > 50) {
    return { value: input.mode === 'setnull' ? null : value, valid: false };
  }
  return { value, valid: true };
}
