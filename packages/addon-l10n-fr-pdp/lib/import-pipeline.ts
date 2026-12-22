// Pure import decisions of Odoo 20 l10n_fr_pdp for UBL 2.1 FR and Factur-X.
// Source: odoo-old/addons/l10n_fr_pdp/models/account_edi_xml_cii_facturx.py:124-155
//         odoo-old/addons/l10n_fr_pdp/models/account_edi_xml_ubl_21_fr.py:268-309
//         odoo-old/addons/l10n_fr_pdp/models/account_move.py:303-314,778-787
//
// The invoice records, attachments and currency records stay in the ORM; the
// decisions below take their values.

import { EN16931_CUSTOMIZATION_ID, CPRO_CUSTOMIZATION_ID } from './ubl-fr';

/** The import builder chosen for a customization id, or null to delegate. */
export type FrenchUblImportBuilder = 'account.edi.xml.ubl_21_fr';

/**
 * _get_ubl_cii_builder_from_xml_tree (account_move.py:303-314) and
 * _get_import_file_type (account_move.py:778-787): the Chorus Pro
 * customization id always selects the French builder; the plain EN16931 id
 * does too when the company uses the Approved Platform.
 */
export function getUblCiiBuilderForCustomization(input: {
  readonly customizationId: string | null | undefined;
  readonly proxyType: string | null | undefined;
}): FrenchUblImportBuilder | null {
  if (input.customizationId === CPRO_CUSTOMIZATION_ID) {
    return 'account.edi.xml.ubl_21_fr';
  }
  if (input.customizationId === EN16931_CUSTOMIZATION_ID && input.proxyType === 'pdp') {
    return 'account.edi.xml.ubl_21_fr';
  }
  return null;
}

/** _import_ubl_invoice_add_customer_values' party tag (account_edi_xml_ubl_21_fr.py:268-274). */
export function getImportCustomerPartyTag(odooDocumentType: string): string {
  return odooDocumentType === 'sale' ? 'AccountingCustomerParty' : 'AccountingSupplierParty';
}

export interface PrepaidAmountDecision {
  /** Whether Odoo enters the prepaid-amount branch at all. */
  readonly applies: boolean;
  readonly prepaidAmount: number;
  /** Downpayment references that were found in the database. */
  readonly foundNames: readonly string[];
  /** Downpayment references that were not found; amounts are probably wrong. */
  readonly missingNames: readonly string[];
}

/**
 * _import_cii_invoice_add_prepaid_amount (account_edi_xml_cii_facturx.py:124-155)
 * and _import_ubl_invoice_add_prepaid_amount (account_edi_xml_ubl_21_fr.py:281-309):
 * a final invoice following downpayments reports their amount as prepaid. The
 * downpayment lines are copied (negative on vendor bills) by the ORM, which is
 * out of scope; the port decides the branch and reports which references
 * could not be matched. The "A downpayment of %s was detected." log is a
 * formatLang message and stays with the caller.
 */
export function getPrepaidAmountDecision(input: {
  readonly profileId: string | null | undefined;
  readonly prepaidAmountText: string | null | undefined;
  readonly referencedNames: readonly string[];
  readonly foundRefs: ReadonlySet<string>;
  readonly currencyIsZero: (amount: number) => boolean;
}): PrepaidAmountDecision {
  if (!['B4', 'S4', 'M4'].includes(input.profileId ?? '')) {
    return { applies: false, prepaidAmount: 0, foundNames: [], missingNames: [] };
  }
  const prepaidAmount = Number(input.prepaidAmountText ?? 0);
  if (input.currencyIsZero(prepaidAmount)) {
    return { applies: true, prepaidAmount, foundNames: [], missingNames: [] };
  }
  return {
    applies: true,
    prepaidAmount,
    foundNames: input.referencedNames.filter((name) => input.foundRefs.has(name)),
    missingNames: input.referencedNames.filter((name) => !input.foundRefs.has(name)),
  };
}
