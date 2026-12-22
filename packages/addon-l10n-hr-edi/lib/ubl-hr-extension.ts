// Pure ports of the CIUS HR tax-extension nodes of Odoo 20.
// Source: odoo-old/addons/l10n_hr_edi/models/account_edi_xml_ubl_hr.py
//   _add_hr_extension_node                          :210-269
//   _ubl_default_tax_category_grouping_key          :326-361
//   _ubl_get_tax_category_node                      :363-368
//   _ubl_get_line_item_node_classified_tax_category_node :370-376
//   _setup_base_lines                               :378-383
//
// The base grouping key comes from @odoo/addon-account-edi-ubl-cii
// (account_edi_ubl.py:136-201). The extension builder mutates the document
// node exactly like Odoo: it pops the HR fields from the normal tax subtotals
// after copying them into the extension.

import type {
  BaseLineRef,
  NodeValue,
  TaxCategoryGroupingContext,
  TaxCategoryGroupingKey,
  TaxDataRef,
  TaxRef,
  XmlNode,
  XmlNodeValue,
} from '@odoo/addon-account-edi-ubl-cii';
import { ublDefaultTaxCategoryGroupingKey } from '@odoo/addon-account-edi-ubl-cii';

/** l10n.hr.tax.category values used by the HR tax overrides. */
export interface HrTaxCategoryRef {
  readonly codeUntdid?: string | null;
  readonly name?: string | null;
  readonly description?: string | null;
}

/** account.tax values the HR UBL overrides read. */
export interface HrTaxRef extends TaxRef {
  readonly l10nHrTaxCategory?: HrTaxCategoryRef | null;
  readonly taxExigibility: 'on_invoice' | 'on_payment';
  /** html2plaintext(tax.invoice_legal_notes or ''); the HTML conversion is not ported. */
  readonly invoiceLegalNotesPlaintext?: string | null;
  /** 'ubl_cii_tax_exemption_reason_code' in tax._fields. */
  readonly hasUblCiiTaxExemptionReasonCodeField?: boolean;
}

export interface HrTaxDataRef extends TaxDataRef {
  readonly tax: HrTaxRef;
}

/**
 * The HR-augmented grouping key: the base key plus the Croatian category name
 * and the cash-basis legal note. taxCategoryCode and taxExemptionReason may
 * be overwritten by HR values, so they are widened to plain strings.
 */
export interface HrTaxCategoryGroupingKey extends Omit<
  TaxCategoryGroupingKey,
  'taxCategoryCode' | 'taxExemptionReason'
> {
  readonly taxCategoryCode: string | null;
  readonly taxExemptionReason: string | null;
  readonly hrCategoryName: string | null;
  readonly invoiceLegalNotesStr: string | null;
}

/**
 * _ubl_default_tax_category_grouping_key (account_edi_xml_ubl_hr.py:326-361):
 * a zero percent tax with an HR category replaces the category code with the
 * HR UNTDID code and, unless the tax-extension module supplies a reason code,
 * the exemption reason with the HR category description. Cash-basis taxes
 * carry their legal note (plaintext here), defaulting to the Croatian note.
 */
export function hrTaxCategoryGroupingKey(
  baseLine: BaseLineRef,
  taxData: HrTaxDataRef | null | undefined,
  context: TaxCategoryGroupingContext,
): HrTaxCategoryGroupingKey | undefined {
  const groupingKey = ublDefaultTaxCategoryGroupingKey(baseLine, taxData, context);
  if (!groupingKey || !taxData) {
    return undefined;
  }
  const tax = taxData.tax;
  const hrCategory = tax.l10nHrTaxCategory ?? null;
  let key: HrTaxCategoryGroupingKey = {
    ...groupingKey,
    hrCategoryName: hrCategory?.name ?? null,
    invoiceLegalNotesStr:
      tax.taxExigibility === 'on_payment'
        ? tax.invoiceLegalNotesPlaintext || 'Obračun po naplaćenoj naknadi'
        : null,
  };
  if (hrCategory && tax.amountType === 'percent' && !tax.amount) {
    key = { ...key, taxCategoryCode: hrCategory.codeUntdid ?? null };
    const taxExtension = Boolean(
      tax.hasUblCiiTaxExemptionReasonCodeField && tax.ublCiiTaxExemptionReasonCode,
    );
    if (!taxExtension) {
      key = { ...key, taxExemptionReason: hrCategory.description ?? null };
    }
  }
  return key;
}

function withNameText(node: XmlNode, text: string | null): NodeValue {
  const nameNode = (node['cbc:Name'] ?? {}) as NodeValue;
  return { ...nameNode, _text: text };
}

/**
 * _ubl_get_tax_category_node (account_edi_xml_ubl_hr.py:363-368): the base
 * tax category node gains the HR category name and cash-basis note node.
 */
export function hrTaxCategoryNode(
  baseNode: XmlNode,
  taxCategory: Pick<HrTaxCategoryGroupingKey, 'hrCategoryName' | 'invoiceLegalNotesStr'>,
): XmlNode {
  return {
    ...baseNode,
    'cbc:Name': withNameText(baseNode, taxCategory.hrCategoryName),
    'hrextac:HRObracunPDVPoNaplati': { _text: taxCategory.invoiceLegalNotesStr },
  };
}

/**
 * _ubl_get_line_item_node_classified_tax_category_node
 * (account_edi_xml_ubl_hr.py:370-376): the line tax category node gains the
 * HR category name and the exemption reason code and reason.
 */
export function hrLineItemTaxCategoryNode(
  baseNode: XmlNode,
  taxCategory: Pick<
    HrTaxCategoryGroupingKey,
    'hrCategoryName' | 'taxExemptionReasonCode' | 'taxExemptionReason'
  >,
): XmlNode {
  return {
    ...baseNode,
    'cbc:Name': withNameText(baseNode, taxCategory.hrCategoryName),
    'cbc:TaxExemptionReasonCode': { _text: taxCategory.taxExemptionReasonCode },
    'cbc:TaxExemptionReason': { _text: taxCategory.taxExemptionReason },
  };
}

/** A base-line record reduced to the KPD fields. */
export interface HrKpdRecordRef {
  /** 'l10n_hr_kpd_category_id' in record._fields. */
  readonly hasKpdCategoryField: boolean;
  /** record.l10n_hr_kpd_category_id, as the category code the XML writer emits. */
  readonly kpdCategoryCode?: string | null;
}

/**
 * _setup_base_lines (account_edi_xml_ubl_hr.py:378-383): a base line whose
 * record has the KPD field carries the category as its item classification
 * code. Returns undefined when Odoo does not set the key.
 */
export function hrKpdClassificationCode(record?: HrKpdRecordRef | null): string | null | undefined {
  if (!record || !record.hasKpdCategoryField) {
    return undefined;
  }
  return record.kpdCategoryCode ?? null;
}

/**
 * _add_hr_extension_node (account_edi_xml_ubl_hr.py:210-269): build the
 * HRFISK20Data extension from the already assembled tax totals. Each tax
 * category's HR name, cash-basis note and tax scheme are moved into the
 * extension, the cash-basis value is document-wide (the first non-empty one
 * wins, as in Odoo's 'or'), and the out-of-scope amount is always '0.00'.
 * Mutates and returns documentNode like Odoo.
 */
export function addHrExtensionNode(documentNode: XmlNode): XmlNode {
  let cashBasisLine: unknown = false;
  const taxTotals = documentNode['cac:TaxTotal'] as XmlNode[];
  const hrTaxTotals: XmlNode[] = [];
  for (const total of taxTotals) {
    const taxSubtotals = total['cac:TaxSubtotal'] as XmlNode[];
    const hrTaxSubtotals: XmlNode[] = [];
    for (const subtotal of taxSubtotals) {
      const taxCategories = subtotal['cac:TaxCategory'] as XmlNode[];
      const hrTaxCategories: XmlNode[] = [];
      for (const category of taxCategories) {
        const cashBasisFlag = category['hrextac:HRObracunPDVPoNaplati'];
        delete category['hrextac:HRObracunPDVPoNaplati'];
        cashBasisLine = cashBasisLine || cashBasisFlag;
        const hrTaxName = category['cbc:Name'] as XmlNode;
        const hrTaxNameText = (hrTaxName as Record<string, unknown>)['_text'];
        delete category['cbc:Name'];
        hrTaxCategories.push({
          'cbc:ID': category['cbc:ID'],
          'cbc:Name': hrTaxName,
          'cbc:Percent': category['cbc:Percent'],
          'cbc:TaxExemptionReasonCode': category['cbc:TaxExemptionReasonCode'],
          'cbc:TaxExemptionReason': category['cbc:TaxExemptionReason'],
          'hrextac:HRTaxScheme':
            hrTaxNameText !== 'HR:POVNAK' ? category['cac:TaxScheme'] : { _text: 'OTH' },
        });
      }
      hrTaxSubtotals.push({
        'cbc:TaxableAmount': subtotal['cbc:TaxableAmount'],
        'cbc:TaxAmount': subtotal['cbc:TaxAmount'],
        'hrextac:HRTaxCategory': [...hrTaxCategories],
      });
    }
    hrTaxTotals.push({
      'cbc:TaxAmount': total['cbc:TaxAmount'],
      'hrextac:HRTaxSubtotal': [...hrTaxSubtotals],
    });
  }
  const legalMonetaryTotal = documentNode['cac:LegalMonetaryTotal'] as XmlNode;
  const taxExclusiveAmount = legalMonetaryTotal['cbc:TaxExclusiveAmount'] as XmlNode;
  const outOfScopeNode: NodeValue = {
    currencyID: taxExclusiveAmount.currencyID,
    _text: '0.00',
  };
  documentNode['ext:UBLExtensions'] = {
    'ext:UBLExtension': {
      'ext:ExtensionContent': {
        'hrextac:HRFISK20Data': {
          'hrextac:HRObracunPDVPoNaplati': cashBasisLine as XmlNodeValue,
          'hrextac:HRTaxTotal': hrTaxTotals,
          'hrextac:HRLegalMonetaryTotal': {
            'cbc:TaxExclusiveAmount': taxExclusiveAmount,
            'hrextac:OutOfScopeOfVATAmount': outOfScopeNode,
          },
        },
      },
    },
  };
  return documentNode;
}
