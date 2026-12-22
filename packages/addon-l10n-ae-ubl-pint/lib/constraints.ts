// Source: odoo-old/addons/l10n_ae_ubl_pint/models/account_edi_xml_pint_ae.py:265-378
// (_export_document_node_constraints override).
//
// The document node is reduced to the values the checks read, as
// account_edi_common's constraint helpers are in @odoo/addon-account-edi-ubl-cii.
// The parent constraints are an input: only the AE block is ported here.
// The messages are Odoo's English source strings.

import type { ConstraintDict, ConstraintValue, XmlNode } from '@odoo/addon-account-edi-ubl-cii';

export interface AeConstraintInput {
  /** The constraints returned by the parent builders. */
  readonly baseConstraints?: ConstraintDict;
  readonly documentNode: XmlNode;
  /** `_is_document(vals, 'invoice', 'self_invoice')`. */
  readonly isInvoice: boolean;
}

function child(node: XmlNode | null | undefined, key: string): XmlNode | null {
  const value = node?.[key];
  if (!value || Array.isArray(value) || typeof value !== 'object') {
    return null;
  }
  return value as XmlNode;
}

function nodeText(node: XmlNode | null | undefined, key: string): string | null {
  const value = child(node, key)?._text;
  if (value === null || value === undefined) {
    return null;
  }
  return String(value);
}

function childList(node: XmlNode | null | undefined, key: string): XmlNode[] {
  const value = node?.[key];
  return Array.isArray(value)
    ? value.filter(
        (item): item is XmlNode =>
          Boolean(item) && typeof item === 'object' && !Array.isArray(item),
      )
    : [];
}

/**
 * _export_document_node_constraints override
 * (account_edi_xml_pint_ae.py:265-378): the AE rules on top of the parent
 * constraints: Free Trade Zone needs a Beneficiary ID (ibr-007-ae), Disclosed
 * Agent Billing a Principal ID (ibr-137-ae), an "Others" billing frequency a
 * note (ibr-160-ae); a credit note needs a reason (ibr-158-ae) and, unless
 * Volume Discount, a preceding invoice (ibr-055-ae); a Passport registration
 * needs its issuing country and a Trade license its authority name
 * (ibr-010/012 and ibr-101/172-ae); goods need an HS code and services a
 * service accounting code per line (ibr-184/185-ae).
 */
export function getAeDocumentNodeConstraints(input: AeConstraintInput): ConstraintDict {
  const constraints: Record<string, ConstraintValue> = { ...(input.baseConstraints ?? {}) };
  const documentNode = input.documentNode;
  const transactionTypeCode = nodeText(documentNode, 'cbc:ProfileExecutionID') ?? '';

  // 1. Transaction Type (BTAE-02)
  if (
    transactionTypeCode.slice(0, 1) === '1' &&
    !child(child(documentNode, 'cac:BuyerCustomerParty'), 'cac:Party')
  ) {
    constraints['ibr_007_ae_beneficiary_id_required'] =
      'Beneficiary ID is missing for a Free Trade Zone supply [IBR-007-AE].';
  }
  if (
    transactionTypeCode.slice(5, 6) === '1' &&
    !child(child(documentNode, 'cac:SellerSupplierParty'), 'cac:Party')
  ) {
    constraints['ibr_137_ae_principal_id_required'] =
      'Principal ID is missing for a Disclosed Agent Billing supply [IBR-137-AE].';
  }
  const invoicePeriod = child(documentNode, 'cac:InvoicePeriod');
  if (
    nodeText(invoicePeriod, 'cbc:DescriptionCode') === 'OTH' &&
    !child(documentNode, 'cbc:Note')?._text
  ) {
    constraints['ibr_160_ae_billing_frequency_note_required'] =
      'When using billing frequency "Others", it must be explained in the Terms & Conditions [IBR-160-AE].';
  }

  // 2. Credit Note (BTAE-03, IBG-03)
  if (!input.isInvoice) {
    const reasonCode = nodeText(child(documentNode, 'cac:DiscrepancyResponse'), 'cbc:ResponseCode');
    if (nodeText(documentNode, 'cbc:CreditNoteTypeCode') === '381' && !reasonCode) {
      constraints['ibr_158_ae_credit_note_reason_required'] =
        'Credit Note Reason is missing [IBR-158-AE].';
    }
    const billingReferences = documentNode['cac:BillingReference'];
    const hasBillingReference = Array.isArray(billingReferences)
      ? billingReferences.length > 0
      : Boolean(billingReferences);
    if (reasonCode && reasonCode !== 'VD' && !hasBillingReference) {
      constraints['ibr_055_ae_preceding_invoice_required'] =
        'The credited invoice is missing: set it in "Reversal Of", or use the Volume Discount reason [IBR-055-AE].';
    }
  }

  // 3. Legal Registration Identifier (BTAE-15, BTAE-16)
  const parties = [
    ['cac:AccountingSupplierParty', 'IBR-012-AE', 'IBR-172-AE'],
    ['cac:AccountingCustomerParty', 'IBR-010-AE', 'IBR-101-AE'],
  ] as const;
  for (const [partyKey, passportRule, authorityRule] of parties) {
    const party = child(child(documentNode, partyKey), 'cac:Party');
    if (!party) {
      continue;
    }
    const partyName = nodeText(child(party, 'cac:PartyName'), 'cbc:Name') ?? '';
    for (const legalEntity of childList(party, 'cac:PartyLegalEntity')) {
      const companyIdNode = child(legalEntity, 'cbc:CompanyID');
      if (!companyIdNode || companyIdNode.schemeAgencyName) {
        continue;
      }
      const schemeAgencyId = companyIdNode.schemeAgencyID as string | null | undefined;
      if (schemeAgencyId === 'PAS') {
        const key = `${passportRule.toLowerCase().replaceAll('-', '_')}_passport_country_required`;
        constraints[key] = `${partyName}: Passport Issuing Country is missing [${passportRule}].`;
      } else if (schemeAgencyId === 'TL') {
        const key = `${authorityRule.toLowerCase().replaceAll('-', '_')}_authority_name_required`;
        constraints[key] = `${partyName}: Authority Name is missing [${authorityRule}].`;
      }
    }
  }

  // 4. Invoice Lines (IBG-25)
  const lineKey = input.isInvoice ? 'cac:InvoiceLine' : 'cac:CreditNoteLine';
  childList(documentNode, lineKey).forEach((line, index) => {
    const lineIdx = index + 1;
    const lineItem = child(line, 'cac:Item');
    if (!lineItem) {
      return;
    }
    const classifications = childList(lineItem, 'cac:CommodityClassification');
    let itemType: string | null = null;
    for (const node of classifications) {
      if (node['cbc:CommodityCode']) {
        itemType = nodeText(node, 'cbc:CommodityCode');
        break;
      }
    }
    const hasHsCode = classifications.some((node) => Boolean(node['cbc:ItemClassificationCode']));
    const hasSac = Boolean(nodeText(child(lineItem, 'cac:AdditionalItemIdentification'), 'cbc:ID'));
    if ((itemType === 'G' || itemType === 'B') && !hasHsCode) {
      constraints[`ibr_184_ae_line_hs_code_required_${lineIdx}`] =
        `Line ${lineIdx}: HS Code is missing for goods [IBR-184-AE].`;
    }
    if ((itemType === 'S' || itemType === 'B') && !hasSac) {
      constraints[`ibr_185_ae_line_service_accounting_code_required_${lineIdx}`] =
        `Line ${lineIdx}: Service Accounting Code is missing for services [IBR-185-AE].`;
    }
  });

  return constraints;
}
