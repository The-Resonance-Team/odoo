// Source: odoo-old/addons/l10n_my_ubl_pint/models/account_edi_xml_pint_my.py:111-131
// (_export_invoice_constraints override).
//
// The document node is reduced to what the checks read; the parent
// constraints are an input and only the MY block is ported here. The
// messages are Odoo's English source strings.

import type { ConstraintDict, ConstraintValue, XmlNode } from '@odoo/addon-account-edi-ubl-cii';

const SST_REGISTRATION_MESSAGE =
  'If your business is registered for SST, please provide your registration number in your company details.\n' +
  'Otherwise, you are not allowed to charge sales or services taxes in the e-Invoice.';

export interface PintMyConstraintInput {
  /** The constraints returned by the parent builders. */
  readonly baseConstraints?: ConstraintDict;
  /** `document_node['cac:TaxTotal']`. */
  readonly taxTotalNodes: readonly XmlNode[];
}

function nodeList(node: XmlNode, key: string): XmlNode[] {
  const value = node[key];
  return Array.isArray(value)
    ? value.filter(
        (item): item is XmlNode =>
          Boolean(item) && typeof item === 'object' && !Array.isArray(item),
      )
    : [];
}

/**
 * _export_invoice_constraints override (account_edi_xml_pint_my.py:111-131):
 * a tax category O with a non-zero percent sets `peppol_my_sst_registration`,
 * then the `tax_on_line` and `cen_en16931_tax_line` parent constraints are
 * dropped (goods tax is paid by the manufacturer in Malaysia, so an invoice
 * without taxes is common).
 *
 * Faithful quirk: the document node maps `cbc:ID` and `cbc:Percent` as
 * `{'_text': ...}` dictionaries, so comparing `cbc:ID` to the string 'O'
 * never matches and the message is unreachable; the port keeps the exact
 * comparison.
 */
export function pintMyExportInvoiceConstraints(input: PintMyConstraintInput): ConstraintDict {
  const constraints: Record<string, ConstraintValue> = { ...(input.baseConstraints ?? {}) };

  for (const taxTotalNode of input.taxTotalNodes) {
    for (const taxSubtotalNode of nodeList(taxTotalNode, 'cac:TaxSubtotal')) {
      for (const taxCategoryNode of nodeList(taxSubtotalNode, 'cac:TaxCategory')) {
        const taxCategoryId: unknown = taxCategoryNode['cbc:ID'];
        const percent: unknown = taxSubtotalNode['cbc:Percent'];
        if (taxCategoryId === 'O' && percent !== 0) {
          constraints['peppol_my_sst_registration'] = SST_REGISTRATION_MESSAGE;
          break;
        }
      }
    }
  }

  delete constraints['tax_on_line'];
  delete constraints['cen_en16931_tax_line'];

  return constraints;
}
