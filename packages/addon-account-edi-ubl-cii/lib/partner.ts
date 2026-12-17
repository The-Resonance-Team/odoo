// Pure ports of the res.partner UBL/CII routing and format selections of Odoo 20.
// Source: odoo-old/addons/account_edi_ubl_cii/models/res_partner.py
//   _compute_is_ubl_format              :143-147
//   _compute_routing_identifier        :156-163
//   _inverse_routing_identifier        :165-174
//   _compute_available_routing_schemes :176-184
//   _validate_identifier_by_scheme     :211-224
//   _get_ubl_cii_formats                :256-258
//   _get_ubl_cii_formats_info           :260-275
//   _get_ubl_cii_formats_by_country     :277-287
//   _get_suggested_ubl_cii_edi_format   :289-303
//   _get_suggested_peppol_edi_format    :309-312
//   _get_peppol_edi_format              :314-316
//   _get_peppol_formats                :318-321
//   _get_edi_builder                   :323-337
//   _import_retrieve_customer_from_routing_identifier :339-350
// and odoo-old/addons/account/models/company.py:37-41 (PEPPOL_DEFAULT_COUNTRIES).
//
// The fields, the ORM and the identifier validation of the base package are
// the caller's; the functions handle plain values.

export const PEPPOL_DEFAULT_COUNTRIES: readonly string[] = [
  'AT',
  'BE',
  'CH',
  'CY',
  'CZ',
  'DE',
  'DK',
  'EE',
  'ES',
  'FI',
  'FR',
  'IE',
  'IS',
  'LT',
  'LU',
  'LV',
  'MT',
  'NL',
  'NO',
  'SE',
  'SI',
];

export interface UblCiiFormatInfo {
  readonly countries?: readonly string[] | false | null;
  readonly onPeppol?: boolean;
  readonly sequence?: number;
  readonly embedAttachments?: boolean;
}

export type UblCiiFormatsInfo = Readonly<Record<string, UblCiiFormatInfo>>;

/** _get_ubl_cii_formats_info (res_partner.py:260-275) at the pin. */
export const DEFAULT_UBL_CII_FORMATS_INFO: UblCiiFormatsInfo = {
  ubl_bis3: {
    countries: PEPPOL_DEFAULT_COUNTRIES,
    onPeppol: true,
    sequence: 200,
    embedAttachments: true,
  },
  xrechnung: { countries: ['DE'], sequence: 200, onPeppol: true },
  ubl_a_nz: { countries: ['NZ', 'AU'], onPeppol: false },
  nlcius: { countries: ['NL'], onPeppol: true },
  ubl_sg: { countries: ['SG'], onPeppol: false },
  facturx: { countries: ['FR'], onPeppol: false },
  zugferd: { countries: ['DE'], onPeppol: false },
};

/** _get_ubl_cii_formats (res_partner.py:256-258): the format keys. */
export function getUblCiiFormats(info: UblCiiFormatsInfo): string[] {
  return Object.keys(info);
}

/** _get_ubl_cii_formats_by_country (res_partner.py:277-287): format keys per covered country. */
export function getUblCiiFormatsByCountry(info: UblCiiFormatsInfo): Record<string, string[]> {
  const countries = new Set<string>();
  for (const formatInfo of Object.values(info)) {
    for (const country of formatInfo.countries || []) {
      countries.add(country);
    }
  }
  const result: Record<string, string[]> = {};
  for (const countryCode of countries) {
    result[countryCode] = Object.entries(info)
      .filter(([, formatInfo]) => (formatInfo.countries || []).includes(countryCode))
      .map(([formatKey]) => formatKey);
  }
  return result;
}

/** _get_peppol_formats (res_partner.py:318-321). */
export function getPeppolFormats(info: UblCiiFormatsInfo): string[] {
  return Object.entries(info)
    .filter(([, formatInfo]) => formatInfo.onPeppol)
    .map(([formatKey]) => formatKey);
}

export interface SuggestedFormatInput {
  readonly info: UblCiiFormatsInfo;
  /** _deduce_country_code() of the commercial partner. */
  readonly countryCode?: string | null;
  readonly hasLeitwegId?: boolean;
}

/**
 * _get_suggested_ubl_cii_edi_format (res_partner.py:289-303): a country with
 * one format suggests it; with several, a German Leitweg-ID prefers
 * XRechnung and otherwise the lowest sequence wins (100 by default). No
 * country match suggests nothing.
 */
export function getSuggestedUblCiiEdiFormat(input: SuggestedFormatInput): string | null {
  const formatMapping = getUblCiiFormatsByCountry(input.info);
  const countryCode = input.countryCode;
  if (!countryCode || !(countryCode in formatMapping)) {
    return null;
  }
  const formatsByCountry = formatMapping[countryCode];
  if (!formatsByCountry) {
    return null;
  }
  if (formatsByCountry.length === 1) {
    return formatsByCountry[0] ?? null;
  }
  if (input.hasLeitwegId) {
    return 'xrechnung';
  }
  let best: string | null = null;
  let bestSequence = Number.POSITIVE_INFINITY;
  for (const format of formatsByCountry) {
    const sequence = input.info[format]?.sequence ?? 100;
    if (sequence < bestSequence) {
      bestSequence = sequence;
      best = format;
    }
  }
  return best;
}

/**
 * _get_suggested_peppol_edi_format (res_partner.py:309-312): the suggested
 * format when it is a Peppol one, UBL BIS3 otherwise.
 */
export function getSuggestedPeppolEdiFormat(input: SuggestedFormatInput): string {
  const suggestedFormat = getSuggestedUblCiiEdiFormat(input);
  return suggestedFormat && getPeppolFormats(input.info).includes(suggestedFormat)
    ? suggestedFormat
    : 'ubl_bis3';
}

/**
 * _get_peppol_edi_format (res_partner.py:314-316): the explicit partner format
 * wins over the suggestion.
 */
export function getPeppolEdiFormat(
  input: SuggestedFormatInput & { readonly invoiceEdiFormat?: string | null },
): string {
  return input.invoiceEdiFormat ?? getSuggestedPeppolEdiFormat(input);
}

/** _compute_is_ubl_format (res_partner.py:143-147). */
export function isUblFormat(
  invoiceEdiFormat: string | null | undefined,
  info: UblCiiFormatsInfo,
): boolean {
  return Boolean(invoiceEdiFormat && getUblCiiFormats(info).includes(invoiceEdiFormat));
}

export type EdiBuilderFormat =
  | 'account.edi.xml.ubl_de'
  | 'account.edi.xml.cii'
  | 'account.edi.xml.ubl_a_nz'
  | 'account.edi.xml.ubl_nl'
  | 'account.edi.xml.ubl_bis3'
  | 'account.edi.xml.ubl_sg'
  | null;

/** _get_edi_builder (res_partner.py:323-337): the builder model of a partner format. */
export function getEdiBuilderFormat(invoiceEdiFormat: string): EdiBuilderFormat {
  switch (invoiceEdiFormat) {
    case 'xrechnung':
      return 'account.edi.xml.ubl_de';
    case 'facturx':
    case 'zugferd':
      return 'account.edi.xml.cii';
    case 'ubl_a_nz':
      return 'account.edi.xml.ubl_a_nz';
    case 'nlcius':
      return 'account.edi.xml.ubl_nl';
    case 'ubl_bis3':
      return 'account.edi.xml.ubl_bis3';
    case 'ubl_sg':
      return 'account.edi.xml.ubl_sg';
    default:
      return null;
  }
}

export interface CustomerSearchCriteria {
  readonly criteria: readonly {
    readonly domain: readonly (readonly [string, string, string])[];
  }[];
}

/**
 * _import_retrieve_customer_from_routing_identifier (res_partner.py:339-350):
 * a routing scheme and endpoint become a partner search domain.
 */
export function retrieveCustomerFromRoutingIdentifier(input: {
  readonly routingScheme?: string | null;
  readonly routingEndpoint?: string | null;
}): CustomerSearchCriteria | undefined {
  if (!input.routingScheme || !input.routingEndpoint) {
    return undefined;
  }
  return {
    criteria: [
      {
        domain: [
          ['routing_scheme', '=', input.routingScheme],
          ['routing_endpoint', '=', input.routingEndpoint],
        ],
      },
    ],
  };
}

/**
 * _get_ubl_cii_edi_format (res_partner.py:305-307): the explicit partner
 * format wins over the country suggestion.
 */
export function getUblCiiEdiFormat(
  input: SuggestedFormatInput & { readonly invoiceEdiFormat?: string | null },
): string | null {
  return input.invoiceEdiFormat ?? getSuggestedUblCiiEdiFormat(input);
}
