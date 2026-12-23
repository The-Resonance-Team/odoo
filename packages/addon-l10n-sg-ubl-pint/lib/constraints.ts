// Source: odoo-old/addons/l10n_sg_ubl_pint/models/account_edi_xml_pint_sg.py:68-88
// (_export_invoice_constraints_new override).
//
// Quirk: nothing calls _export_invoice_constraints_new on the UBL/PINT chain
// in Odoo 20; only account_edi_xml_cii_facturx._export_invoice calls it. The
// PINT SG builder inherits account.edi.xml.ubl_bis3, so this override is dead
// code and the SG messages never reach _export_invoice. The logic is ported
// as written.
//
// The document node is reduced to what the checks read; the parent
// constraints are an input. The messages are Odoo's English source strings.

import {
  checkRequiredFields,
  type ConstraintDict,
  type ConstraintValue,
  type XmlNode,
} from '@odoo/addon-account-edi-ubl-cii';

import { isSgTaxCategory, sgRequiresSellerAddress } from './tax-category';

const SG_TAX_CATEGORY_MESSAGE =
  'You must set a Singaporean tax category on each taxes of the invoice.';

/** The supplier values the address checks read, as a res.partner record. */
export interface PintSgSupplierRef {
  /** `res.partner.display_name`, used in the required-field message. */
  readonly displayName: string;
  readonly street?: string | null;
  readonly zip?: string | null;
  /** The other res.partner fields `_check_required_fields` may inspect. */
  readonly [fieldName: string]: unknown;
}

export interface PintSgConstraintInput {
  /** The constraints returned by the parent builder. */
  readonly baseConstraints?: ConstraintDict;
  /** `document_node['cac:TaxTotal']`. */
  readonly taxTotalNodes: readonly XmlNode[];
  /** `vals['supplier']` (the company partner). */
  readonly supplier: PintSgSupplierRef;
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

/** res.partner field labels in Odoo 20: fields.Char() named street and zip. */
function fieldLabel(fieldName: string): string {
  return fieldName
    .replace(/_ids?$/, '')
    .replaceAll('_', ' ')
    .replace(/(^|\s)\p{Ll}/gu, (match) => match.toUpperCase());
}

/**
 * The recordset branch of _check_required_fields (account_edi_common.py:414-448)
 * for one field: null when set, Odoo's "The field ... is required on ..."
 * message otherwise. ORM metadata (fields_get) is reduced to the name-derived
 * label and the given display name.
 */
function requiredFieldConstraint(supplier: PintSgSupplierRef, fieldName: string): string | null {
  const check = checkRequiredFields(supplier, fieldName);
  if (check.ok) {
    return null;
  }
  return `The field '${fieldLabel(fieldName)}' is required on '${supplier.displayName}'.`;
}

/**
 * _export_invoice_constraints_new (account_edi_xml_pint_sg.py:68-88): every
 * tax category of every tax subtotal must be a SG GST category, and the
 * address-requiring codes also check the seller street and post code. The
 * parent constraints are copied, not mutated. A missing TaxSubtotal or
 * TaxCategory list iterates nothing instead of raising KeyError.
 */
export function pintSgExportInvoiceConstraintsNew(input: PintSgConstraintInput): ConstraintDict {
  const constraints: Record<string, ConstraintValue> = { ...(input.baseConstraints ?? {}) };

  for (const taxTotalNode of input.taxTotalNodes) {
    for (const taxSubtotalNode of nodeList(taxTotalNode, 'cac:TaxSubtotal')) {
      for (const taxCategoryNode of nodeList(taxSubtotalNode, 'cac:TaxCategory')) {
        const idNode = taxCategoryNode['cbc:ID'];
        const code =
          idNode && typeof idNode === 'object' && !Array.isArray(idNode) ? idNode._text : undefined;
        const categoryCode = typeof code === 'string' ? code : undefined;

        if (!isSgTaxCategory(categoryCode)) {
          constraints['sg_vat_category_required'] = SG_TAX_CATEGORY_MESSAGE;
        }
        if (sgRequiresSellerAddress(categoryCode)) {
          constraints['sg_seller_street_addr_required'] = requiredFieldConstraint(
            input.supplier,
            'street',
          );
          constraints['sg_seller_post_code_required'] = requiredFieldConstraint(
            input.supplier,
            'zip',
          );
        }
      }
    }
  }

  return constraints;
}
