// Pure ports of the Odoo 20 account_peppol res.partner selections.
// Source: odoo-old/addons/account_peppol/models/res_partner.py
//   _compute_available_peppol_sending_methods :55-61
//   _compute_available_peppol_edi_formats     :63-69
//   _compute_available_routing_schemes        :71-78
//   _update_peppol_state_per_company          :197-223
// The fields, the ORM filters and the writes are the caller's.

import { PEPPOL_LIST } from './selections';

/**
 * _compute_available_peppol_sending_methods (res_partner.py:55-61): the Peppol
 * method is hidden when the company's country is not Peppol accessible.
 */
export function computeAvailablePeppolSendingMethods(
  selection: readonly (readonly [string, string])[],
  companyCountryCode: string | null | undefined,
  peppolCountries: readonly string[] = PEPPOL_LIST,
): string[] {
  const methods = selection.map(([code]) => code);
  if (!companyCountryCode || !peppolCountries.includes(companyCountryCode)) {
    return methods.filter((method) => method !== 'peppol');
  }
  return methods;
}

/**
 * _compute_available_peppol_edi_formats (res_partner.py:63-69): the Peppol
 * formats when sending by Peppol, every format otherwise.
 */
export function computeAvailablePeppolEdiFormats(input: {
  readonly sendingMethod?: string | null;
  readonly peppolFormats: readonly string[];
  readonly allFormats: readonly string[];
}): string[] {
  return input.sendingMethod === 'peppol' ? [...input.peppolFormats] : [...input.allFormats];
}

/**
 * _compute_available_routing_schemes (res_partner.py:71-78): the 'odemo'
 * demonstration EAS is only offered in demo mode.
 */
export function filterRoutingSchemesForEdiMode(
  schemes: readonly string[],
  ediMode: string,
): string[] {
  if (ediMode === 'demo') {
    return [...schemes];
  }
  return schemes.filter((scheme) => scheme !== 'odemo');
}

export interface PeppolStatePartner {
  readonly id: number;
  readonly routingScheme?: string | null;
  readonly routingEndpoint?: string | null;
  readonly isUblFormat?: boolean;
  readonly countryCode?: string | null;
  readonly companyId?: number | null;
}

/**
 * _update_peppol_state_per_company (res_partner.py:197-223) selection: without
 * changed values, fully configured Peppol-country partners; when a routing or
 * format value changed, every Peppol-country partner.
 */
export function selectPartnersForPeppolStateUpdate(input: {
  readonly vals?: Readonly<Record<string, unknown>> | null;
  readonly partners: readonly PeppolStatePartner[];
  readonly peppolCountries?: readonly string[];
}): PeppolStatePartner[] {
  const peppolCountries = input.peppolCountries ?? PEPPOL_LIST;
  if (input.vals === null || input.vals === undefined) {
    return input.partners.filter(
      (partner) =>
        partner.routingScheme &&
        partner.routingEndpoint &&
        partner.isUblFormat &&
        partner.countryCode &&
        peppolCountries.includes(partner.countryCode),
    );
  }
  const keys = Object.keys(input.vals);
  if (
    keys.some((key) => ['routing_scheme', 'routing_endpoint', 'invoice_edi_format'].includes(key))
  ) {
    return input.partners.filter(
      (partner) => partner.countryCode && peppolCountries.includes(partner.countryCode),
    );
  }
  return [];
}
