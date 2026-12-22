/**
 * Greek CIUS (UBL GR) helpers from Odoo 20
 * `l10n_gr_edi/models/account_edi_xml_ubl_gr.py`.
 *
 * The UBL base builder (`ubl_bis3`) is not ported; these functions are the
 * GR-specific deltas Odoo applies on a document node. A node is the plain
 * nested object Odoo builds before rendering: keys are UBL element names and
 * a value is a node, an array of nodes, or a leaf object with `_text`.
 */
import { greekVatCompact } from './vat';

/** A UBL document node: element name to node(s) or a `{ _text, ...attrs }` leaf. */
export type UblNode = Record<string, unknown>;

/** A leaf node with a text value and optional attributes. */
export interface UblLeaf extends Record<string, unknown> {
  _text: string;
}

/** Format an ISO date (or date-time) as Odoo's `%d/%m/%Y`. */
function formatDateDdMmYyyy(isoDate: string): string {
  const [year, month, day] = isoDate.slice(0, 10).split('-');
  return `${day}/${month}/${year}`;
}

/**
 * The Greek invoice number of BT-1.
 *
 * Odoo 20 `l10n_gr_edi/models/account_edi_xml_ubl_gr.py:14-28`
 * (`_format_greek_invoice_number`): `VAT|Issue date|Installation sn.|
 * Invoice Type|Series|eINV Issue sn.`, where the VAT is compacted, the date
 * is `DD/MM/YYYY`, the installation serial is the company branch number,
 * the series is the first `/` part of the name and the serial number the
 * last. The CIUS comments map these to GR-R-001-2..7.
 */
export function greekInvoiceNumber(input: {
  companyVat: string | null | undefined;
  issueDate: string;
  branchNumber: number | null | undefined;
  invType: string | null | undefined;
  name: string;
}): string {
  const nameParts = input.name.split('/');
  return [
    greekVatCompact(input.companyVat),
    formatDateDdMmYyyy(input.issueDate),
    String(input.branchNumber ?? 0),
    input.invType ?? '',
    nameParts[0],
    nameParts[nameParts.length - 1],
  ].join('|');
}

/**
 * Export file name of a Greek invoice XML.
 *
 * Odoo 20 `l10n_gr_edi/models/account_edi_xml_ubl_gr.py:11-12`
 * (`_export_invoice_filename`): `<name with / as _>_gr_peppol_cius.xml`.
 */
export function exportInvoiceFilename(name: string): string {
  return `${name.replaceAll('/', '_')}_gr_peppol_cius.xml`;
}

/** Append a node under a key that holds one node or a list of nodes. */
function appendNode(node: UblNode, key: string, value: UblNode): void {
  const current = node[key];
  const list = Array.isArray(current) ? current : current ? [current] : [];
  list.push(value);
  node[key] = list;
}

/**
 * Greek header nodes: the BT-1 invoice number and the BT-10 buyer reference.
 *
 * Odoo 20 `l10n_gr_edi/models/account_edi_xml_ubl_gr.py:30-44`
 * (`_add_invoice_header_nodes`, after `super()`): `cbc:ID` is replaced with
 * {@link greekInvoiceNumber}; `cbc:BuyerReference` is the contracting
 * authority name when set. Mutates and returns `documentNode`.
 */
export function addInvoiceHeaderNodes(
  documentNode: UblNode,
  input: {
    companyVat: string | null | undefined;
    issueDate: string;
    branchNumber: number | null | undefined;
    invType: string | null | undefined;
    name: string;
    contractingAuthorityName?: string | null;
  },
): UblNode {
  documentNode['cbc:ID'] = { _text: greekInvoiceNumber(input) };
  if (input.contractingAuthorityName) {
    documentNode['cbc:BuyerReference'] = { _text: input.contractingAuthorityName };
  }
  return documentNode;
}

/**
 * Greek invoice-node references: M.AR.K, project/contract, or billing reference.
 *
 * Odoo 20 `l10n_gr_edi/models/account_edi_xml_ubl_gr.py:46-79`
 * (`_get_invoice_node`, after `super()`): the mark is appended as an
 * `cac:AdditionalDocumentReference` with description `##M.AR.K##`; a
 * non-credit document adds `cac:ProjectReference` (`budget|project`) and
 * `cac:ContractDocumentReference`; a credit note adds `cac:BillingReference`
 * with the original invoice number (empty when there is no reversed entry).
 * `documentType` is Odoo's `vals['document_type']`. Mutates and returns
 * `documentNode`.
 */
export function addInvoiceNodeGreekValues(
  documentNode: UblNode,
  input: {
    documentType: string;
    mark: string | number;
    budgetType?: string | null;
    projectReference?: string | null;
    contractReference?: string | null;
    reversedInvoiceNumber?: string | null;
  },
): UblNode {
  appendNode(documentNode, 'cac:AdditionalDocumentReference', {
    'cbc:ID': { _text: String(input.mark) },
    'cbc:DocumentDescription': { _text: '##M.AR.K##' },
  });

  if (input.documentType !== 'credit_note') {
    documentNode['cac:ProjectReference'] = {
      'cbc:ID': { _text: `${input.budgetType ?? ''}|${input.projectReference ?? ''}` },
    };
    documentNode['cac:ContractDocumentReference'] = {
      'cbc:ID': { _text: input.contractReference ?? '' },
    };
  } else {
    documentNode['cac:BillingReference'] = {
      'cac:InvoiceDocumentReference': {
        'cbc:ID': { _text: input.reversedInvoiceNumber ?? '' },
      },
    };
  }
  return documentNode;
}

/**
 * Compact a Peppol endpoint id with scheme `9933`.
 *
 * Odoo 20 `l10n_gr_edi/models/account_edi_xml_ubl_gr.py:81-86`
 * (`_ubl_add_party_endpoint_id_node`, after `super()`): only a
 * `cbc:EndpointID` leaf whose `schemeID` is `9933` is compacted with
 * `stdnum.gr.vat.compact`. Mutates and returns `partyNode`.
 */
export function addPartyEndpointId(partyNode: UblNode): UblNode {
  const endpoint = partyNode['cbc:EndpointID'] as UblLeaf | undefined;
  if (endpoint && endpoint.schemeID === '9933') {
    endpoint._text = greekVatCompact(endpoint._text);
  }
  return partyNode;
}

/**
 * Add the contracting authority code to the customer's party identification.
 *
 * Odoo 20 `l10n_gr_edi/models/account_edi_xml_ubl_gr.py:88-101`
 * (`_ubl_add_party_identification_nodes`, after `super()`): only when the
 * party is the invoice customer and the commercial partner has a
 * contracting authority code (BT-46); appended to `cac:PartyIdentification`
 * as `cbc:ID`. Mutates and returns `partyNode`.
 */
export function addPartyIdentification(
  partyNode: UblNode,
  input: { isCustomer: boolean; contractingAuthorityCode?: string | null },
): UblNode {
  if (input.isCustomer && input.contractingAuthorityCode) {
    appendNode(partyNode, 'cac:PartyIdentification', {
      'cbc:ID': { _text: input.contractingAuthorityCode },
    });
  }
  return partyNode;
}

/**
 * Add the BT-158 CPV code to an invoice line's item node.
 *
 * Odoo 20 `l10n_gr_edi/models/account_edi_xml_ubl_gr.py:103-120`
 * (`_add_invoice_line_item_nodes`, after `super()`): a line without a CPV
 * code adds nothing; otherwise `cac:CommodityClassification` gets a
 * `cbc:ItemClassificationCode` with `listID` `STI`. Mutates and returns
 * `lineNode`.
 */
export function addLineItemNodes(lineNode: UblNode, cpvCode: string | null | undefined): UblNode {
  if (!cpvCode) {
    return lineNode;
  }
  const item = (lineNode['cac:Item'] as UblNode | undefined) ?? {};
  lineNode['cac:Item'] = item;
  appendNode(item, 'cac:CommodityClassification', {
    'cbc:ItemClassificationCode': { _text: cpvCode, listID: 'STI' },
  });
  return lineNode;
}

/** The invoice values the Greek business rules read. */
export interface GreekBusinessRuleInput {
  supplierVat?: string | null;
  buyerVat?: string | null;
  invType?: string | null;
  mark?: string | null;
  contractingAuthorityName?: string | null;
  contractingAuthorityCode?: string | null;
  moveType: string;
  budgetType?: string | null;
  projectReference?: string | null;
  reversedEntry?: boolean;
  lines: readonly { hasProduct: boolean; cpvCode?: string | null }[];
}

/**
 * Greek CIUS business-rule violations, keyed by rule code.
 *
 * Odoo 20 `l10n_gr_edi/models/account_edi_xml_ubl_gr.py:127-154`
 * (`_validate_greek_business_rules`): each entry maps a rule code to its
 * English message when the rule is violated (Odoo's condition tuple). The
 * BT-158 message keeps Odoo's missing space between the two concatenated
 * sentences. An empty object means no violation.
 */
export function greekBusinessRuleConstraints(
  input: GreekBusinessRuleInput,
): Record<string, string> {
  const constraints: Record<string, string> = {};
  const supplierVat = input.supplierVat ?? '';
  const buyerVat = input.buyerVat ?? '';
  const checks: [string, boolean, string][] = [
    ['gr_r_001_5', !input.invType, 'Missing Greek Invoice type'],
    ['gr_r_003', !supplierVat.toUpperCase().startsWith('EL'), "Supplier VAT must start with 'EL'"],
    ['gr_r_004_1', !input.mark, 'M.AR.K number is required for Suppliers'],
    [
      'gr_r_006',
      !buyerVat || !buyerVat.toUpperCase().startsWith('EL'),
      "Buyer VAT must start with prefix 'EL'",
    ],
    [
      'gr_bt_10',
      !input.contractingAuthorityName,
      'Contracting authority name is required for Greek buyer',
    ],
    [
      'gr_bt_46',
      !input.contractingAuthorityCode,
      'Contracting authority code is required for Greek buyer',
    ],
    [
      'gr_r_007',
      input.moveType !== 'out_refund' && !(input.budgetType && input.projectReference),
      'Budget Type and Project reference is required for B2G invoicing',
    ],
    [
      'gr_bt_25',
      input.moveType === 'out_refund' && !input.reversedEntry,
      'A Greek CIUS credit note must reference the original invoice.',
    ],
  ];
  for (const [code, violated, message] of checks) {
    if (violated) {
      constraints[code] = message;
    }
  }
  for (const line of input.lines) {
    if (line.hasProduct && !line.cpvCode) {
      constraints['gr_bt_158'] =
        'Each invoice line with a product must have a CPV code for Greek B2G invoicing.' +
        'Set CPV code on the product or on the line.';
      break;
    }
  }
  return constraints;
}

/**
 * The `ubl_gr` entry of the UBL/CII formats info.
 *
 * Odoo 20 `l10n_gr_edi/models/res_partner.py:55-57`
 * (`_get_ubl_cii_formats_info`): Greece is a Peppol country.
 */
export const UBL_GR_FORMAT_INFO = {
  countries: ['GR'],
  onPeppol: true,
} as const;
