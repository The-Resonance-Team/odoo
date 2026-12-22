// Pure export constraints for the MyInvois document.
// Source: odoo-old/addons/l10n_my_edi/models/account_edi_xml_ubl_my.py
// Odoo validates the generated XML node tree; the rewrite validates the same
// values through a plain snapshot. The caller turns the returned messages into
// a UserError / RedirectWarning.

import { hasTooManySstNumbers } from './partner';

/** `E_164_REGEX` (account_edi_xml_ubl_my.py:41). */
export const E164_PATTERN = /^\+[1-9]\d{1,14}$/;

/** `_l10n_my_edi_get_formatted_phone_number` (account_edi_xml_ubl_my.py:830-835). */
export function formatPhoneNumber(number: string | null | undefined): string {
  if (!number) {
    return '';
  }
  return number.replace(/ /g, '').replace(/\(/g, '').replace(/\)/g, '').replace(/-/g, '');
}

export interface ConstraintPartner {
  readonly id: number;
  readonly name: string;
  readonly displayName: string;
  /** `commercial_partner_id.display_name`; defaults to displayName. */
  readonly commercialPartnerDisplayName?: string;
  readonly phone?: string | null;
  readonly identificationType?: string | null;
  readonly identificationNumber?: string | null;
  readonly sstRegistrationNumber?: string | null;
  readonly industrialClassificationCode?: string | null;
  readonly hasState?: boolean;
  readonly city?: string | null;
  readonly hasCountry?: boolean;
  readonly street?: string | null;
}

export interface ConstraintLine {
  /** The line `cbc:ID` text (the 1-based line index) used in the constraint key. */
  readonly id: string;
  /** The `cac:Item/cbc:Name` text used in the message. */
  readonly name: string;
  readonly classificationCode?: string | null;
  readonly taxCategories: readonly {
    readonly code: string;
    readonly exemptionReason?: string | null;
  }[];
}

export interface DocumentConstraintsInput {
  readonly supplier: ConstraintPartner;
  readonly customer: ConstraintPartner;
  readonly documentName?: string | null;
  readonly documentId?: string | null;
  readonly documentRecordId: number;
  readonly documentDisplayName: string;
  readonly documentTypeCode: string;
  readonly isConsolidated: boolean;
  /** Party identifications of the customer (supplier for self-billed), TIN first. */
  readonly partyIdentificationValues: readonly string[];
  readonly lines: readonly ConstraintLine[];
}

export interface ValidationMessageParams {
  readonly companyName?: string;
  readonly partnerName?: string;
  readonly lineName?: string;
  readonly invoiceName?: string;
}

/**
 * `_l10n_my_edi_make_validation_error` message table
 * (account_edi_xml_ubl_my.py:650-724), with Odoo's interpolation and
 * punctuation. The English source strings are returned: translations are not
 * ported.
 */
export function validationErrorMessage(
  code: string,
  params: ValidationMessageParams = {},
): string | undefined {
  const messages: Record<string, string> = {
    industrial_classification_required: `The industrial classification must be defined on company: ${params.companyName}`,
    phone_number_format: `The following partner's phone number should follow the E.164 format: ${params.partnerName}`,
    phone_number_required: `The following partner's phone number is missing: ${params.partnerName}`,
    required_id: `The following partner's identification type or number is missing: ${params.partnerName}`,
    no_state: `The following partner's state is missing: ${params.partnerName}`,
    no_city: `The following partner's city is missing: ${params.partnerName}`,
    no_country: `The following partner's country is missing: ${params.partnerName}`,
    no_street: `The following partner's street is missing: ${params.partnerName}`,
    class_code_required: `You must set a classification code either on the line itself or on the product of line: ${params.lineName}`,
    adjustment_origin: `You cannot send a debit / credit note for invoice ${params.invoiceName} as it has not yet been sent to MyInvois.`,
    too_many_sst: `The following partner's should have at most two SST numbers, separated by a semicolon : ${params.partnerName}`,
    tax_ids_required: `You must set a tax on the line : ${params.lineName}.\nIf taxes are not applicable, please set a 0%% tax with a tax type 'Not Applicable'.`,
    tax_exemption_required: `You must set a Tax Exemption Reason on the invoice : ${params.invoiceName} as some taxes have the type 'Tax exemption' without a reason set.`,
    tax_exemption_required_on_tax:
      'You must set a Tax Exemption Reason on each tax exempt taxes in order to use them in a Consolidated Invoice.',
    missing_general_public:
      "Classification code '004' can only be used for consolidated e-invoice issued to general public (TIN of 'EI00000000010', BRN/NRIC of 'NA')",
    general_public_requires_004:
      "TIN 'EI00000000010' (General Public / Consolidated e-Invoice) with BRN/NRIC of 'NA' requires classification code '004' on every invoice line.",
    document_id_too_long: `The "Bill Reference" for ${params.invoiceName} exceeds the maximum limit of 50 characters.`,
  };
  return messages[code];
}

/** The constraint key format of `_l10n_my_edi_make_validation_error` (account_edi_xml_ubl_my.py:724). */
export function validationConstraintKey(recordIdentifier: string | number, code: string): string {
  return `myinvois_${recordIdentifier}_${code}`;
}

/** `_check_required_fields` on a partner (account_edi_common.py:414-441). */
export function requiredPartnerFieldError(fieldLabel: string, partnerDisplayName: string): string {
  return `The field '${fieldLabel}' is required on ${partnerDisplayName}.`;
}

/**
 * `_export_myinvois_document_constraints` (account_edi_xml_ubl_my.py:570-648).
 * Returns only the failing constraints, keyed like Odoo
 * (`myinvois_{record_identifier}_{code}`); Odoo's dict also keeps the passing
 * entries as falsy values and its caller filters them out.
 *
 * The document-name message is an approximation: Odoo's
 * `_check_required_fields` is called with the whole export vals dict and
 * embeds its repr in the message, which has no ORM-free equivalent.
 */
export function exportDocumentConstraints(input: DocumentConstraintsInput): Record<string, string> {
  const constraints: Record<string, string> = {};
  const add = (identifier: string | number, code: string, params: ValidationMessageParams) => {
    const message = validationErrorMessage(code, params);
    if (message !== undefined) {
      constraints[validationConstraintKey(identifier, code)] = message;
    }
  };

  if (!input.supplier.name) {
    constraints['myinvois_supplier_name_required'] = requiredPartnerFieldError(
      'Name',
      input.supplier.displayName,
    );
  }
  if (!input.customer.name) {
    constraints['myinvois_customer_name_required'] = requiredPartnerFieldError(
      'Name',
      input.customer.displayName,
    );
  }
  if (!input.documentName) {
    constraints['myinvois_document_name_required'] =
      "The element document_name is required on ('document_name',).";
  }

  if (!input.supplier.industrialClassificationCode) {
    add('supplier', 'industrial_classification_required', {
      companyName: input.supplier.displayName,
    });
  }

  for (const partnerType of ['supplier', 'customer'] as const) {
    const partner = input[partnerType];
    const commercialName = partner.commercialPartnerDisplayName ?? partner.displayName;
    if (partner.phone !== 'NA') {
      if (!E164_PATTERN.test(formatPhoneNumber(partner.phone))) {
        add(partnerType, 'phone_number_format', { partnerName: partner.displayName });
      }
    } else if (!partner.phone) {
      // Odoo's branch order means this is unreachable for null/'' phones.
      add(partnerType, 'phone_number_required', { partnerName: partner.displayName });
    }
    if (!partner.identificationType || !partner.identificationNumber) {
      add(partnerType, 'required_id', { partnerName: commercialName });
    }
    if (!partner.hasState) {
      add(partnerType, 'no_state', { partnerName: partner.displayName });
    }
    if (!partner.city) {
      add(partnerType, 'no_city', { partnerName: partner.displayName });
    }
    if (!partner.hasCountry) {
      add(partnerType, 'no_country', { partnerName: partner.displayName });
    }
    if (!partner.street) {
      add(partnerType, 'no_street', { partnerName: partner.displayName });
    }
    if (hasTooManySstNumbers(partner.sstRegistrationNumber)) {
      add(partnerType, 'too_many_sst', { partnerName: commercialName });
    }
  }

  for (const line of input.lines) {
    if (!line.classificationCode) {
      add(line.id, 'class_code_required', { lineName: line.name });
    }
    if (line.taxCategories.length === 0) {
      add(line.id, 'tax_ids_required', { lineName: line.name });
    }
    for (const taxCategory of line.taxCategories) {
      if (taxCategory.code === 'E' && !taxCategory.exemptionReason) {
        add(
          line.id,
          input.isConsolidated ? 'tax_exemption_required_on_tax' : 'tax_exemption_required',
          {
            invoiceName: line.name,
          },
        );
      }
    }
  }

  const vat = input.partyIdentificationValues[0];
  const identificationNumber =
    input.partyIdentificationValues.length > 1 ? input.partyIdentificationValues[1] : undefined;
  const isGeneralPublic = vat === 'EI00000000010' && identificationNumber === 'NA';
  const lineCodes = input.lines.map((line) => line.classificationCode);
  const hasConsolidatedLine = lineCodes.some((code) => code === '004');
  const hasRegularLine = lineCodes.some((code) => code !== '004');

  if (hasConsolidatedLine && !isGeneralPublic) {
    add(input.customer.id, 'missing_general_public', {});
  }
  if (isGeneralPublic && hasRegularLine) {
    add(input.customer.id, 'general_public_requires_004', {});
  }

  if (input.documentId && input.documentId.length > 50) {
    add(input.documentRecordId, 'document_id_too_long', { invoiceName: input.documentDisplayName });
  }

  return constraints;
}
