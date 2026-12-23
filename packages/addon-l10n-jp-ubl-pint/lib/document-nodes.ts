// Pure ports of the JP PINT document-node overlays of Odoo 20.
// Source: odoo-old/addons/l10n_jp_ubl_pint/models/account_edi_xml_pint_jp.py
//   _ubl_add_customization_id_node    :51-54
//   _ubl_add_profile_id_node          :56-59
//   _ubl_add_invoice_period_nodes     :61-72
//   _ubl_add_party_legal_entity_nodes :74-84
//
// Odoo mutates the document/party nodes built by the inherited UBL chain.
// Here the nodes are plain objects and each JP overlay returns a copy; the
// inherited construction itself is the base package's or a ledger gap.

import { PINT_JP_COUNTRY_CODE, PINT_JP_CUSTOMIZATION_ID, PINT_JP_PROFILE_ID } from './pint-jp';

export interface UblTextNode {
  _text?: string | number | boolean | null;
  readonly [attribute: string]: unknown;
}

export interface UblNode {
  [tag: string]: UblTextNode | UblNode | UblNode[] | UblTextNode[] | null | undefined;
}

/**
 * _ubl_add_customization_id_node (account_edi_xml_pint_jp.py:51-54): the JP
 * PINT customization id replaces whatever the inherited builder set.
 */
export function addJpCustomizationIdNode(documentNode: UblNode): UblNode {
  return { ...documentNode, 'cbc:CustomizationID': { _text: PINT_JP_CUSTOMIZATION_ID } };
}

/**
 * _ubl_add_profile_id_node (account_edi_xml_pint_jp.py:56-59): JP forces the
 * Peppol billing profile, overriding the PINT document-type choice (the PINT
 * base sets selfbilling for self invoices at account_edi_ubl_pint.py:16-23).
 */
export function addJpProfileIdNode(documentNode: UblNode): UblNode {
  return { ...documentNode, 'cbc:ProfileID': { _text: PINT_JP_PROFILE_ID } };
}

export interface InvoicePeriodInput {
  /** Whether vals['invoice'] is set. */
  readonly hasInvoice: boolean;
  /** invoice.invoice_date (a string here), null when the date is unset. */
  readonly invoiceDate: string | null;
}

function asNode(value: UblNode[string]): UblNode {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as UblNode)
    : {};
}

/**
 * _ubl_add_invoice_period_nodes (account_edi_xml_pint_jp.py:61-72): for an
 * invoice whose period node is still empty, both period dates are the invoice
 * date ([aligned-ibrp-052] needs a period or a line period).
 */
export function addJpInvoicePeriodNodes(documentNode: UblNode, input: InvoicePeriodInput): UblNode {
  const nodes = asNode(documentNode['cac:InvoicePeriod']);
  if (!input.hasInvoice || Object.keys(nodes).length > 0) {
    return documentNode;
  }
  return {
    ...documentNode,
    'cac:InvoicePeriod': {
      ...nodes,
      'cbc:StartDate': { _text: input.invoiceDate },
      'cbc:EndDate': { _text: input.invoiceDate },
    },
  };
}

export interface PartyLegalEntityNode {
  readonly 'cbc:RegistrationName'?: UblTextNode;
  readonly 'cbc:CompanyID'?: UblTextNode | null;
  readonly [tag: string]: unknown;
}

/**
 * _ubl_add_party_legal_entity_nodes (account_edi_xml_pint_jp.py:74-84): when
 * the commercial partner is in Japan, the optional legal-entity CompanyID is
 * cleared on every node (its scheme would have to come from ISO/IEC 6523).
 * The ISO 6523 node construction inherited from PINT
 * (account_edi_ubl.py:862-876) is not ported.
 */
export function clearJpPartyLegalEntityCompanyIds(
  nodes: readonly PartyLegalEntityNode[],
  commercialPartnerCountryCode: string | null | undefined,
): PartyLegalEntityNode[] {
  if (commercialPartnerCountryCode !== PINT_JP_COUNTRY_CODE) {
    return [...nodes];
  }
  return nodes.map((node) => ({ ...node, 'cbc:CompanyID': null }));
}
