// Pure company decisions of Odoo 20 l10n_fr_pdp: terminology, registration,
// Flow 10 reporting enablement and the supported document types.
// Source: odoo-old/addons/l10n_fr_pdp/models/res_company.py:16-17,92-108,130-138,165-189,201-221,227-267,268-271

import type { CalendarDate, PdpPeriodicity } from './dates';
import { getPeriodFlowProperties } from './dates';
import { usesFrenchTerminology } from './territories';

/** IAP endpoints (res_company.py:16-17). */
export const PDP_ENDPOINT = 'https://pdp.odoo.com';
export const PDP_TEST_ENDPOINT = 'https://pdp.test.odoo.com';

/** _get_einvoicing_network_name (res_company.py:96-101). */
export function getEinvoicingNetworkName(
  countryCode: string | null | undefined,
  fallback: string,
): string {
  return usesFrenchTerminology(countryCode) ? 'the Approved Platform' : fallback;
}

/** _get_einvoicing_identifier_name (res_company.py:102-107). */
export function getEinvoicingIdentifierName(
  countryCode: string | null | undefined,
  fallback: string,
): string {
  return usesFrenchTerminology(countryCode) ? 'French e-invoicing identifier' : fallback;
}

/** _compute_l10n_fr_pdp_registered (res_company.py:130-138). */
export function computePdpRegistered(input: {
  readonly proxyState: string | null | undefined;
  readonly annuaireStartDate: CalendarDate | null | undefined;
  readonly today: CalendarDate;
}): boolean {
  return Boolean(
    input.proxyState === 'receiver' &&
    input.annuaireStartDate &&
    input.annuaireStartDate <= input.today,
  );
}

/** _compute_l10n_fr_f10_enable_reporting (res_company.py:253-267). */
export function computeF10EnableReporting(input: {
  readonly sendToPpf: boolean;
  readonly hasEdiUser: boolean;
  readonly fiscalCountryCode: string | null | undefined;
  readonly currencyName: string | null | undefined;
}): boolean {
  return Boolean(
    input.sendToPpf &&
    input.hasEdiUser &&
    input.fiscalCountryCode === 'FR' &&
    input.currencyName === 'EUR',
  );
}

/** _pdp_get_iap_url (res_company.py:268-271). */
export function getPdpIapUrl(ediMode: 'prod' | 'test' | 'demo' | string): string {
  return ediMode === 'prod' ? PDP_ENDPOINT : PDP_TEST_ENDPOINT;
}

/** _pdp_supported_document_types (res_company.py:201-215). */
export const PDP_SUPPORTED_DOCUMENT_TYPES: ReadonlyMap<string, string> = new Map([
  [
    'urn:un:unece:uncefact:data:standard:CrossDomainAcknowledgementAndResponse:100::CrossDomainAcknowledgementAndResponse##urn:peppol:france:billing:cdv:1.0::D22B',
    'French CDAR (Lifecycle Messages)',
  ],
  [
    'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2::Invoice##urn:cen.eu:en16931:2017::2.1',
    'UBL V2.1 Invoice',
  ],
  [
    'urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2::CreditNote##urn:cen.eu:en16931:2017::2.1',
    'UBL V2.1 CreditNote',
  ],
  [
    'urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100::CrossIndustryInvoice##urn:cen.eu:en16931:2017::D16B',
    'CII',
  ],
  [
    'urn:peppol:doctype:pdf+xml##urn:cen.eu:en16931:2017#conformant#urn:peppol:france:billing:Factur-X:1.0::D22B',
    'French Factur-X',
  ],
  [
    'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2::Invoice##urn:cen.eu:en16931:2017#compliant#urn:peppol:france:billing:cius:1.0::2.1',
    'UBL EN16931 French CIUS Invoice',
  ],
  [
    'urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2::CreditNote##urn:cen.eu:en16931:2017#compliant#urn:peppol:france:billing:cius:1.0::2.1',
    'UBL EN16931 French CIUS CreditNote',
  ],
  [
    'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2::Invoice##urn:cen.eu:en16931:2017#conformant#urn:peppol:france:billing:extended:1.0::2.1',
    'UBL EN16931 French CTC Extended Invoice',
  ],
  [
    'urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2::CreditNote##urn:cen.eu:en16931:2017#conformant#urn:peppol:france:billing:extended:1.0::2.1',
    'UBL EN16931 French CTC Extended CreditNote',
  ],
  [
    'urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100::CrossIndustryInvoice##urn:cen.eu:en16931:2017#compliant#urn:peppol:france:billing:cius:1.0::D22B',
    'UN/CEFACT EN16931 French CIUS',
  ],
  [
    'urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100::CrossIndustryInvoice##urn:cen.eu:en16931:2017#conformant#urn:peppol:france:billing:extended:1.0::D22B',
    'UN/CEFACT EN16931 French CTC Extended',
  ],
]);

/** _peppol_allows_document_reception (res_company.py:217-221). */
export function pdpAllowsDocumentReception(
  superAllows: boolean,
  countryCode: string | null | undefined,
): boolean {
  return superAllows && countryCode !== 'FR';
}

/**
 * _pdp_get_flow_10_start_date and _compute_l10n_fr_pdp_flow_10_start_date
 * (res_company.py:227-253): the period start of the config-parameter date when
 * set, otherwise of the annuaire start date, at the payment periodicity.
 */
export function getFlow10StartDate(input: {
  readonly parameterStartDate?: CalendarDate | null;
  readonly annuaireStartDate?: CalendarDate | null;
  readonly periodicity: PdpPeriodicity;
}): CalendarDate | null {
  const startDate = input.parameterStartDate || input.annuaireStartDate;
  if (!startDate) {
    return null;
  }
  return getPeriodFlowProperties({
    periodicity: input.periodicity,
    date: startDate,
    reportType: 'payment',
  }).periodStart;
}

/**
 * The two move kinds selected by _l10n_fr_pdp_get_f10_moves_query
 * (res_company.py:165-189): payments are reconciled entries; transactions are
 * the invoice types listed there (purchase receipts are excluded).
 */
export function getF10MoveKind(input: {
  readonly moveType: string;
  readonly hasReconciledReceivableOrPayableLine: boolean;
}): 'payment' | 'transaction' | null {
  if (input.moveType === 'entry' && input.hasReconciledReceivableOrPayableLine) {
    return 'payment';
  }
  if (
    ['out_invoice', 'out_refund', 'out_receipt', 'in_invoice', 'in_refund'].includes(input.moveType)
  ) {
    return 'transaction';
  }
  return null;
}
