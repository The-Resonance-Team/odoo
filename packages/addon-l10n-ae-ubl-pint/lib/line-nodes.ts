// Source: odoo-old/addons/l10n_ae_ubl_pint/models/account_edi_xml_pint_ae.py
//   _ubl_add_line_item_name_description_nodes    :567-576
//   _ubl_add_line_price_node                     :584-610
//   _ubl_add_line_id_node                        :612-620
//   _ubl_add_legal_monetary_total_prepaid_payable_amount_node :622-635
//   _l10n_ae_add_line_price_extension_nodes       :647-678
//   _ubl_add_line_item_commodity_classification_nodes :730-751
//   _l10n_ae_get_base_line_record                :753-761
//   _l10n_ae_get_line_classification_key        :763-772
//   _ubl_get_collapsed_base_line_grouping_key   :774-783
//
// Line nodes are plain trees. Odoo mutates them in place; these return
// copies. Formatted decimals are FloatFmt strings (Odoo keeps the float
// subclass, whose __str__ is exactly this text, the XML writer stringifies it).

import { FloatFmt, type XmlNode } from '@odoo/addon-account-edi-ubl-cii';

import { aeNodeText } from './document-nodes';

/**
 * _ubl_add_line_item_name_description_nodes override
 * (account_edi_xml_pint_ae.py:567-576): the item description (IBT-154) is
 * mandatory (ibr-125-ae), so it falls back to the item name.
 */
export function getAeLineItemNameDescriptionNode(itemNode: XmlNode): XmlNode {
  if (itemNode['cbc:Description']) {
    return { ...itemNode };
  }
  return { ...itemNode, 'cbc:Description': itemNode['cbc:Name'] ?? null };
}

export interface AeLinePriceInput {
  readonly currencyName: string;
  readonly decimalPlaces: number;
  readonly uneceCode: string;
}

/**
 * _ubl_add_line_price_node override (account_edi_xml_pint_ae.py:584-610):
 * IBT-149 and IBT-148 are mandatory (ibr-126-ae), so the base quantity is one
 * and a zero allowance carries the net price as gross base amount.
 */
export function getAeLinePriceNode(priceNode: XmlNode, input: AeLinePriceInput): XmlNode {
  const node: XmlNode = { ...priceNode };
  node['cbc:BaseQuantity'] = { _text: 1, unitCode: input.uneceCode };
  node['cac:AllowanceCharge'] = {
    'cbc:ChargeIndicator': { _text: 'false' },
    'cbc:Amount': {
      _text: new FloatFmt(0, input.decimalPlaces).toString(),
      currencyID: input.currencyName,
    },
    'cbc:BaseAmount': {
      _text: aeNodeText(node, 'cbc:PriceAmount'),
      currencyID: input.currencyName,
    },
  };
  return node;
}

/**
 * _ubl_add_line_id_node override (account_edi_xml_pint_ae.py:612-620): IBT-126
 * is the journal item id. Null keeps the parent line id.
 */
export function getAeLineIdNode(lineNode: XmlNode, recordId?: number | null): XmlNode {
  if (recordId === null || recordId === undefined) {
    return { ...lineNode };
  }
  return { ...lineNode, 'cbc:ID': { _text: recordId } };
}

/**
 * _ubl_add_legal_monetary_total_prepaid_payable_amount_node override
 * (account_edi_xml_pint_ae.py:622-635): the full amount due (IBT-115), with no
 * prepaid amount deducted, plus the payable rounding.
 */
export function getAeLegalMonetaryTotalNode(totalNode: XmlNode, decimalPlaces: number): XmlNode {
  const node: XmlNode = { ...totalNode };
  const payableRoundingAmount = Number(aeNodeText(node, 'cbc:PayableRoundingAmount')) || 0;
  const taxInclusiveAmount = Number(aeNodeText(node, 'cbc:TaxInclusiveAmount'));
  const payableAmount = node['cbc:PayableAmount'];
  node['cbc:PrepaidAmount'] = null;
  node['cbc:PayableAmount'] = {
    ...(payableAmount && !Array.isArray(payableAmount) && typeof payableAmount === 'object'
      ? (payableAmount as XmlNode)
      : {}),
    _text: new FloatFmt(taxInclusiveAmount + payableRoundingAmount, decimalPlaces).toString(),
  };
  return node;
}

export interface AeLinePriceExtensionInput {
  readonly currencyName: string;
  readonly decimalPlaces: number;
  /** `tax_details.total_excluded`. */
  readonly totalExcluded: number;
  readonly taxAmount: number;
  /** The `cbc:ID` of each cac:ClassifiedTaxCategory of the built line. */
  readonly taxCategoryCodes: readonly string[];
}

/**
 * _l10n_ae_add_line_price_extension_nodes (account_edi_xml_pint_ae.py:647-678):
 * BTAE-10, the line amount with VAT, always in the company currency, and
 * BTAE-08, its VAT, except on an exempt line (category E, ibr-163-ae).
 */
export function getAeLinePriceExtensionNode(
  lineNode: XmlNode,
  input: AeLinePriceExtensionInput,
): XmlNode {
  const extension: XmlNode = {
    'cbc:Amount': {
      _text: new FloatFmt(input.totalExcluded + input.taxAmount, input.decimalPlaces).toString(),
      currencyID: input.currencyName,
    },
  };
  if (!input.taxCategoryCodes.includes('E')) {
    extension['cac:TaxTotal'] = {
      'cbc:TaxAmount': {
        _text: new FloatFmt(input.taxAmount, input.decimalPlaces).toString(),
        currencyID: input.currencyName,
      },
    };
  }
  return { ...lineNode, 'cac:ItemPriceExtension': extension };
}

export interface AeCommodityClassificationInput {
  readonly itemType?: 'G' | 'S' | 'B' | false | null;
  readonly goodsServiceType?: string | null;
  readonly hsCode?: string | null;
  readonly serviceAccountingCode?: string | null;
}

export interface AeCommodityClassificationResult {
  readonly nodes: XmlNode[];
  /** Set on the item node as cac:AdditionalItemIdentification, when present. */
  readonly additionalItemIdentification?: XmlNode;
}

/**
 * _ubl_add_line_item_commodity_classification_nodes override
 * (account_edi_xml_pint_ae.py:730-751): with an item type, a CommodityCode
 * (BTAE-13) carries the optional goods type as NatureCode (BTAE-09), goods add
 * their HS code (IBT-158, list HS), services their service accounting code as
 * AdditionalItemIdentification (BTAE-17, scheme SAC). Odoo writes the two
 * nodes on the item as a side effect; they are returned here.
 */
export function getAeCommodityClassificationNodes(
  nodes: readonly XmlNode[],
  input: AeCommodityClassificationInput,
): AeCommodityClassificationResult {
  if (!input.itemType) {
    return { nodes: [...nodes] };
  }
  const commodity: XmlNode = { 'cbc:CommodityCode': { _text: input.itemType } };
  if (input.goodsServiceType) {
    commodity['cbc:NatureCode'] = { _text: input.goodsServiceType };
  }
  const result = [...nodes, commodity];
  if ((input.itemType === 'G' || input.itemType === 'B') && input.hsCode) {
    result.push({ 'cbc:ItemClassificationCode': { _text: input.hsCode, listID: 'HS' } });
  }
  const additionalItemIdentification =
    (input.itemType === 'S' || input.itemType === 'B') && input.serviceAccountingCode
      ? { 'cbc:ID': { _text: input.serviceAccountingCode, schemeID: 'SAC' } }
      : undefined;
  return { nodes: result, additionalItemIdentification };
}

/** A journal item reference, or a collapsed base line wrapping one. */
export interface AeBaseLineRecordRef {
  readonly record?: unknown;
}

/**
 * _l10n_ae_get_base_line_record (account_edi_xml_pint_ae.py:753-761): the
 * journal item of a base line, unwrapping the first line of a collapsed
 * section until a record (not another base line dict) is reached.
 */
export function getAeBaseLineRecord(
  baseLine: AeBaseLineRecordRef | null | undefined,
): Record<string, unknown> | null {
  let record: unknown = baseLine?.record ?? null;
  while (record && typeof record === 'object' && 'record' in record) {
    record = (record as AeBaseLineRecordRef).record ?? null;
  }
  return (record as Record<string, unknown> | null) ?? null;
}

export interface AeLineClassification {
  readonly itemType?: string | false | null;
  readonly goodsServiceType?: string | null;
  readonly hsCode?: string | null;
  readonly serviceAccountingCode?: string | null;
}

/**
 * _l10n_ae_get_line_classification_key (account_edi_xml_pint_ae.py:763-772):
 * the classification values an item carries once, as a tuple the grouping key
 * can hold. A JS object key would need it serialized; the tuple is Odoo's.
 */
export function getAeLineClassificationKey(
  line: AeLineClassification,
): readonly [string, string, string, string] {
  return [
    line.itemType || '',
    line.goodsServiceType || '',
    line.hsCode || '',
    line.serviceAccountingCode || '',
  ];
}

/**
 * _ubl_get_collapsed_base_line_grouping_key override
 * (account_edi_xml_pint_ae.py:774-783): a collapsed section keeps one line
 * per item classification.
 */
export function getAeCollapsedBaseLineGroupingKey(
  baseKey: Readonly<Record<string, unknown>>,
  line: AeLineClassification,
): Record<string, unknown> {
  return { ...baseKey, l10n_ae_classification: getAeLineClassificationKey(line) };
}
