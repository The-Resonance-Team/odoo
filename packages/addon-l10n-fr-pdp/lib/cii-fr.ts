// Pure CII (Factur-X) French export and import decisions of Odoo 20 l10n_fr_pdp.
// Source: odoo-old/addons/l10n_fr_pdp/models/account_edi_cii.py:9-84
//         odoo-old/addons/l10n_fr_pdp/models/account_edi_xml_cii_facturx.py:8-123
//         odoo-old/addons/account_edi_ubl_cii/models/account_edi_cii.py:192-211
//
// Nodes are plain objects keyed by their XML tag; the XML writer is out of scope.

import {
  checkRequiredFields,
  truncateEn16931Address,
  truncateEn16931ItemName,
  truncateEn16931Notes,
} from '@odoo/addon-account-edi-ubl-cii';
import type { RequiredFieldsCheck } from '@odoo/addon-account-edi-ubl-cii';

import { formatFlowDate } from './dates';
import type { CalendarDate } from './dates';

export type CiiNode = Record<string, unknown>;

/** _cii_add_exchanged_document_context_node's PDP branch (account_edi_cii.py:9-16). */
export function getCiiBusinessProcessNode(input: {
  readonly proxyType: string | null | undefined;
  readonly profileId: string;
}): CiiNode | null {
  if (input.proxyType !== 'pdp') {
    return null;
  }
  return {
    'ram:BusinessProcessSpecifiedDocumentContextParameter': {
      'ram:ID': { _text: input.profileId },
    },
  };
}

export interface CiiDateTimeNode {
  readonly 'udt:DateTimeString': { readonly _text: string; readonly format: string } | null;
}

/** _cii_get_date_time_string_node (account_edi_cii.py:192-198). */
export function getCiiDateTimeNode(date: CalendarDate | null | undefined): CiiDateTimeNode {
  return {
    'udt:DateTimeString': date ? { _text: formatFlowDate(date), format: '102' } : null,
  };
}

/** _cii_get_exchanged_document_vals' note list (account_edi_cii.py:200-211). */
export function getCiiIncludedNoteNodes(input: {
  readonly invoiceNote?: string | null;
  readonly defaultNotes: Readonly<Record<string, string>>;
}): CiiNode[] {
  const nodes: CiiNode[] = [];
  if (input.invoiceNote) {
    nodes.push({ 'ram:Content': { _text: input.invoiceNote } });
  }
  for (const [code, content] of Object.entries(input.defaultNotes)) {
    nodes.push({
      'ram:Content': { _text: content },
      'ram:SubjectCode': { _text: code },
    });
  }
  return nodes;
}

/** _cii_get_included_note_node's cap [BR-FR-MAP-18] (account_edi_xml_cii_facturx.py:25-38). */
export function truncateCiiNoteNodes(nodes: readonly CiiNode[]): CiiNode[] {
  return nodes.map((node) => {
    const content = node['ram:Content'] as { _text?: unknown } | undefined;
    if (content && typeof content._text === 'string') {
      return {
        ...node,
        'ram:Content': { ...content, _text: truncateEn16931Notes([content._text])[0] },
      };
    }
    return node;
  });
}

/** _cii_get_line_specified_trade_product_node's cap [BR-FR-MAP-17] (account_edi_xml_cii_facturx.py:39-51). */
export function truncateCiiItemName(node: CiiNode): CiiNode {
  const name = node['ram:Name'] as { _text?: unknown } | undefined;
  if (name && typeof name._text === 'string') {
    return { ...node, 'ram:Name': { ...name, _text: truncateEn16931ItemName(name._text) } };
  }
  return node;
}

/** _cii_get_postal_trade_address_node's caps (account_edi_xml_cii_facturx.py:52-68). */
export function truncateCiiAddressNode(node: CiiNode): CiiNode {
  const field = (tag: string) => (node[tag] as { _text?: unknown } | undefined)?._text;
  const truncated = truncateEn16931Address({
    street: field('ram:LineOne') as string | null | undefined,
    street2: field('ram:LineTwo') as string | null | undefined,
    city: field('ram:CityName') as string | null | undefined,
    zip: field('ram:PostcodeCode') as string | null | undefined,
  });
  const result = { ...node };
  const set = (tag: string, value: string | null | undefined) => {
    const current = result[tag] as { _text?: unknown } | undefined;
    if (current && typeof current._text === 'string') {
      result[tag] = { ...current, _text: value };
    }
  };
  set('ram:LineOne', truncated.street);
  set('ram:LineTwo', truncated.street2);
  set('ram:CityName', truncated.city);
  set('ram:PostcodeCode', truncated.zip);
  return result;
}

/** _cii_add_exchanged_document_node's downpayment branch (account_edi_cii.py:17-28). */
export function getCiiDownpaymentDocumentNode(input: {
  readonly isDownpayment: boolean;
  readonly proxyType: string | null | undefined;
  readonly moveType: string;
  readonly name: string;
  readonly invoiceDate: CalendarDate | null | undefined;
  readonly includedNotes: readonly CiiNode[];
}): CiiNode | null {
  if (!input.isDownpayment || input.proxyType !== 'pdp') {
    return null;
  }
  return {
    'ram:ID': { _text: input.name },
    'ram:TypeCode': { _text: input.moveType === 'out_invoice' ? '386' : '503' },
    'ram:IssueDateTime': getCiiDateTimeNode(input.invoiceDate),
    'ram:IncludedNote': input.includedNotes,
  };
}

/** _cii_get_applicable_header_trade_settlement_node's references (account_edi_cii.py:29-48). */
export function getCiiReferencedDocumentNodes(input: {
  readonly profileId: string;
  readonly proxyType: string | null | undefined;
  readonly downpaymentMoves: readonly {
    readonly name: string;
    readonly invoiceDate: CalendarDate;
    readonly moveType: string;
  }[];
}): CiiNode[] | null {
  if (!['B4', 'S4', 'M4'].includes(input.profileId) || input.proxyType !== 'pdp') {
    return null;
  }
  return input.downpaymentMoves.map((move) => ({
    'ram:IssuerAssignedID': { _text: move.name },
    'ram:FormattedIssueDateTime': {
      'qdt:DateTimeString': {
        _text: formatFlowDate(move.invoiceDate),
        format: '102',
      },
    },
    'ram:TypeCode': { _text: move.moveType === 'out_invoice' ? 386 : 503 },
  }));
}

export interface CiiConstraintsInput {
  readonly proxyType: string | null | undefined;
  readonly invoice: Readonly<Record<string, unknown>>;
  readonly buyer: Readonly<Record<string, unknown>>;
  readonly seller: Readonly<Record<string, unknown>>;
}

/**
 * _cii_constraints with the PDP required fields (account_edi_cii.py:49-84):
 * narration and both parties' routing scheme/endpoint. The ORM fields are
 * plain records; a missing value yields the failed check.
 */
export function getCiiConstraints(input: CiiConstraintsInput): Record<string, RequiredFieldsCheck> {
  if (input.proxyType !== 'pdp') {
    return {};
  }
  return {
    narration: checkRequiredFields(input.invoice, 'narration'),
    buyer_peppol_eas: checkRequiredFields(input.buyer, 'routing_scheme'),
    buyer_peppol_endpoint: checkRequiredFields(input.buyer, 'routing_endpoint'),
    seller_peppol_eas: checkRequiredFields(input.seller, 'routing_scheme'),
    seller_peppol_endpoint: checkRequiredFields(input.seller, 'routing_endpoint'),
  };
}

/** _cii_get_seller_trade_party_node's tax-unit GlobalID (account_edi_xml_cii_facturx.py:69-79). */
export function getCiiSellerTradePartyGlobalId(input: {
  readonly hasTaxUnit: boolean;
  readonly taxUnitSiren: string | null | undefined;
}): CiiNode | null {
  if (!input.hasTaxUnit) {
    return null;
  }
  return { _text: input.taxUnitSiren ?? '', schemeID: '0231' };
}

/** _cii_get_applicable_header_trade_agreement_node's representative (account_edi_xml_cii_facturx.py:80-107). */
export function getCiiTaxRepresentativeNode(input: {
  readonly hasTaxUnit: boolean;
  readonly taxUnitName: string;
  readonly taxUnitVat: string;
  readonly addressNode: CiiNode;
}): { readonly 'ram:SellerTaxRepresentativeTradeParty': CiiNode } | null {
  if (!input.hasTaxUnit) {
    return null;
  }
  return {
    'ram:SellerTaxRepresentativeTradeParty': {
      'ram:Name': { _text: input.taxUnitName },
      'ram:PostalTradeAddress': input.addressNode,
      'ram:SpecifiedTaxRegistration': [{ 'ram:ID': { _text: input.taxUnitVat, schemeID: 'VA' } }],
    },
  };
}

export interface ImportAmountSign {
  readonly moveType: 'invoice' | 'refund';
  readonly qtyFactor: 1 | -1;
}

/** _get_import_document_amount_sign (account_edi_xml_cii_facturx.py:108-123). */
export function getCiiImportDocumentAmountSign(input: {
  readonly fallback: ImportAmountSign | null;
  readonly typeCode: string | null | undefined;
  readonly grandTotalAmount: number | null | undefined;
}): ImportAmountSign | null {
  if (input.fallback) {
    return input.fallback;
  }
  if (input.typeCode == null) {
    return null;
  }
  if (input.typeCode === '503') {
    return { moveType: 'refund', qtyFactor: 1 };
  }
  if (input.typeCode === '386') {
    if (input.grandTotalAmount != null && input.grandTotalAmount < 0) {
      return { moveType: 'refund', qtyFactor: -1 };
    }
    return { moveType: 'invoice', qtyFactor: 1 };
  }
  return null;
}
