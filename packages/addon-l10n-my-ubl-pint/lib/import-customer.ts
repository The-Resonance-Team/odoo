// Source: odoo-old/addons/l10n_my_ubl_pint/models/account_edi_xml_pint_my.py:137-146
// (_import_ubl_invoice_add_customer_values override).
//
// The XML tree is not parsed here: the caller passes the tiny ElementTree
// surface the method uses, exactly as Odoo calls it.

/** The ElementTree node surface the method reads. */
export interface PintMyXmlNode {
  /** `node.findtext('./{*}CompanyID')`. */
  findtext(path: string): string | null;
}

/** The ElementTree surface the method reads. */
export interface PintMyXmlTree {
  /** `tree.find(path)` with `{*}` namespace wildcards. */
  find(path: string): PintMyXmlNode | null;
}

export interface PintMyImportCustomerInput {
  /** `collected_values['odoo_document_type']`. */
  readonly odooDocumentType: string;
  readonly tree: PintMyXmlTree;
}

export interface PintMyImportCustomerValues {
  /** The VAT written over the parent value; null when CompanyID is absent. */
  readonly vat: string | null;
}

/**
 * _import_ubl_invoice_add_customer_values override
 * (account_edi_xml_pint_my.py:137-146): after the parent collected the
 * customer values, the CompanyID of the Party/PartyLegalEntity node is used
 * as the VAT, prioritizing it over the PartyTaxScheme identifier. The party is
 * AccountingCustomerParty for a sale and AccountingSupplierParty otherwise.
 * Returns undefined when the PartyLegalEntity node is absent: Odoo then leaves
 * the parent VAT untouched.
 */
export function pintMyImportCustomerValues(
  input: PintMyImportCustomerInput,
): PintMyImportCustomerValues | undefined {
  const partyTag =
    input.odooDocumentType === 'sale' ? 'AccountingCustomerParty' : 'AccountingSupplierParty';
  const partyLegalEntityNode = input.tree.find(`./{*}${partyTag}/{*}Party/{*}PartyLegalEntity`);
  if (partyLegalEntityNode === null) {
    return undefined;
  }
  return { vat: partyLegalEntityNode.findtext('./{*}CompanyID') };
}
