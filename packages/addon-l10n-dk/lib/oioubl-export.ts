import { splitStreet } from '@odoo/addon-base-address-extended';

// Pure export decisions of the l10n_dk OIOUBL builder and its account.move /
// res.partner hooks. No ORM: partners and moves are plain values.
// Sources:
//   account_edi_xml_oioubl_21.py:63-78  _export_invoice_constraints
//   res_partner.py:133-137              _get_edi_builder
//   res_partner.py:139-143              _get_ubl_cii_formats_info
//   res_partner.py:145-149              _get_suggested_invoice_edi_format
//   account_move.py:62-69               _get_ubl_cii_builder_from_xml_tree
//   account_move.py:71-81               _get_import_file_type
//   account_move.py:101-106             _need_ubl_cii_xml
//   account_move_send.py:15-20          _get_default_invoice_edi_format

export const OIOUBL_21_FORMAT = 'oioubl_21';
export const OIOUBL_21_BUILDER = 'account.edi.xml.oioubl_21';

export interface OioublExportPartner {
  readonly displayName: string;
  readonly street: string | null;
  /** The commercial partner's country code. */
  readonly countryCode: string | null;
  /** The commercial partner's VAT. */
  readonly vat: string | null;
  /** The commercial partner's FR_SIRET additional identifier. */
  readonly siret: string | null;
  /** The commercial partner's DK_CVR additional identifier. */
  readonly cvr: string | null;
}

export interface OioublExportConstraints {
  /** Exactly Odoo's constraint keys with the English messages. */
  readonly messages: Readonly<Record<string, string>>;
  /**
   * _check_required_fields(commercial_partner, 'vat') per partner type: true
   * when a VAT is present. Odoo stores the rendered "field is required"
   * message under the same constraint keys; that rendering (fields_get and
   * display_name) is delegated to the caller.
   */
  readonly vatRequired: { readonly supplier: boolean; readonly customer: boolean };
}

/**
 * _export_invoice_constraints (account_edi_xml_oioubl_21.py:63-78): the
 * OIOUBL-specific requirements layered on the UBL constraints. The base
 * constraints are the caller's; only the OIOUBL keys are returned here.
 */
export function oioublExportConstraints(input: {
  readonly supplier: OioublExportPartner;
  readonly customer: OioublExportPartner;
}): OioublExportConstraints {
  const messages: Record<string, string> = {};
  const vatRequired = { supplier: false, customer: false };
  for (const partnerType of ['supplier', 'customer'] as const) {
    const partner = input[partnerType];
    const buildingNumber = splitStreet(partner.street ?? '').streetNumber;
    if (!buildingNumber) {
      messages[`oioubl21_${partnerType}_building_number_required`] =
        `The following partner's street number is missing: ${partner.displayName}`;
    }
    if (partner.countryCode === 'FR' && !partner.siret) {
      messages['oioubl21_siret_required_for_french_partner'] =
        `A SIRET is required for the french partner: ${partner.displayName}`;
    }
    vatRequired[partnerType] = Boolean(partner.vat);
    if (!input.supplier.cvr) {
      messages['oioubl21_supplier_cvr_required'] =
        `The Danish CVR is required for the supplier: ${input.supplier.displayName}`;
    }
  }
  return { messages, vatRequired };
}

/** _get_edi_builder (res_partner.py:133-137): OIOUBL selects its own builder. */
export function oioublEdiBuilder(invoiceEdiFormat: string): string | null {
  return invoiceEdiFormat === OIOUBL_21_FORMAT ? OIOUBL_21_BUILDER : null;
}

/**
 * _get_ubl_cii_formats_info (res_partner.py:139-143): OIOUBL targets Denmark
 * and is not a Peppol format.
 */
export function oioublFormatsInfo(): {
  readonly oioubl_21: { readonly countries: readonly string[]; readonly onPeppol: boolean };
} {
  return { oioubl_21: { countries: ['DK'], onPeppol: false } };
}

/** _get_suggested_invoice_edi_format (res_partner.py:145-149): DK suggests OIOUBL. */
export function oioublSuggestedInvoiceEdiFormat(countryCode: string | null): string | null {
  return countryCode === 'DK' ? OIOUBL_21_FORMAT : null;
}

/** _get_ubl_cii_builder_from_xml_tree (account_move.py:62-69), deprecated path. */
export function oioublBuilderFromXmlTree(customizationId: string | null): string | null {
  if (customizationId && customizationId.includes('OIOUBL-2')) {
    return OIOUBL_21_BUILDER;
  }
  return null;
}

/**
 * _get_import_file_type OIOUBL branch (account_move.py:71-81): an XML tree
 * whose CustomizationID is exactly 'OIOUBL-2.1'. Null falls back to the
 * generic UBL/CII classification.
 */
export function oioublImportFileType(input: {
  readonly hasXmlTree: boolean;
  readonly customizationId: string | null;
}): string | null {
  if (input.hasXmlTree && input.customizationId && input.customizationId === 'OIOUBL-2.1') {
    return OIOUBL_21_BUILDER;
  }
  return null;
}

/**
 * _need_ubl_cii_xml (account_move.py:101-106): for OIOUBL the base decision is
 * forced off without a commercial-partner VAT or without a valid Nemhandel
 * endpoint.
 */
export function oioublNeedUblCiiXml(input: {
  readonly baseNeed: boolean;
  readonly ublCiiFormat: string;
  readonly commercialPartnerVat: string | null;
  readonly verificationState: string | null;
}): boolean {
  if (
    input.ublCiiFormat === OIOUBL_21_FORMAT &&
    (!input.commercialPartnerVat || input.verificationState !== 'valid')
  ) {
    return false;
  }
  return input.baseNeed;
}

/**
 * _get_default_invoice_edi_format (account_move_send.py:15-20): sending via
 * Nemhandel defaults the format to OIOUBL 2.1.
 */
export function oioublDefaultInvoiceEdiFormat(sendingMethods: readonly string[]): string | null {
  return sendingMethods.includes('nemhandel') ? OIOUBL_21_FORMAT : null;
}
