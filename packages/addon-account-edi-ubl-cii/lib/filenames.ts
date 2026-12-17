// Pure ports of the UBL/CII filenames and Peppol customization ids of Odoo 20.
// Source: odoo-old/addons/account_edi_ubl_cii/models/
//   account_edi_xml_ubl_20._export_invoice_filename        :24-25
//   account_edi_xml_ubl_21._export_invoice_filename        :13-14
//   account_edi_xml_ubl_bis3._export_invoice_filename      :43-44
//   account_edi_xml_ubl_xrechnung._export_invoice_filename :14-15
//   account_edi_xml_ubl_nlcius._export_invoice_filename    :32-33
//   account_edi_xml_ubl_a_nz._export_invoice_filename      :19-20
//   account_edi_xml_ubl_sg._export_invoice_filename        :18-19
//   account_edi_xml_ubl_efff._export_invoice_filename      :17-20
//   account_edi_xml_cii_facturx._export_invoice_filename   :37-40
//   account_edi_xml_ubl_bis3._get_customization_id         :53-58
//   account_edi_xml_ubl_bis3._can_export_selfbilling       :50-52
//   account_edi_xml_ubl_bis3._is_customer_behind_chorus_pro :35-38
//   account_edi_xml_ubl_a_nz._get_customization_id         :26-29
//   account_edi_xml_ubl_sg._get_customization_id           :25-28
//   account_edi_xml_ubl_nlcius._get_customization_id       :39-42
//   account_edi_xml_ubl_xrechnung._get_customization_id    :32-35

export type UblCiiExportFormat =
  | 'ubl_20'
  | 'ubl_21'
  | 'ubl_bis3'
  | 'xrechnung'
  | 'nlcius'
  | 'ubl_a_nz'
  | 'ubl_sg'
  | 'efff'
  | 'facturx'
  | 'zugferd';

export interface ExportFilenameInput {
  readonly format: UblCiiExportFormat;
  /** account.move.name. */
  readonly invoiceName: string;
  /** Company VAT, for the E-FFF prefix. */
  readonly companyVat?: string | null;
  /** Customer country code, for the Factur-X/ZUGFeRD choice. */
  readonly customerCountryCode?: string | null;
}

/**
 * _export_invoice_filename of each builder: the move name with slashes
 * replaced, suffixed by the format. E-FFF prefixes the company VAT and strips
 * every non-word character from the name; Factur-X is named ZUGFeRD for a
 * German customer.
 */
export function exportInvoiceFilename(input: ExportFilenameInput): string {
  const name = input.invoiceName.replaceAll('/', '_');
  switch (input.format) {
    case 'ubl_20':
      return `${name}_ubl_20.xml`;
    case 'ubl_21':
      return `${name}_ubl_21.xml`;
    case 'ubl_bis3':
      return `${name}_ubl_bis3.xml`;
    case 'xrechnung':
      return `${name}_xrechnung.xml`;
    case 'nlcius':
      return `${name}_nlcius.xml`;
    case 'ubl_a_nz':
      return `${name}_a_nz.xml`;
    case 'ubl_sg':
      return `${name}_sg.xml`;
    case 'efff': {
      const vat = input.companyVat ?? '';
      // Python's str \\w is Unicode: keep letters and numbers, drop the underscore too.
      return `efff_${vat}${vat ? '_' : ''}${name.replaceAll(/[^\p{L}\p{N}]/gu, '')}.xml`;
    }
    case 'facturx':
      return input.customerCountryCode === 'DE' ? `${name}_zugferd.xml` : `${name}_factur_x.xml`;
    case 'zugferd':
      return `${name}_zugferd.xml`;
  }
}

export type PeppolProcessType = 'billing' | 'selfbilling';

export type PeppolCustomizationFormat = 'ubl_bis3' | 'xrechnung' | 'nlcius' | 'ubl_a_nz' | 'ubl_sg';

/**
 * _get_customization_id of the Peppol formats: only UBL BIS3 has a
 * self-billing customization at the pin; the national ones return undefined
 * for it.
 */
export function getCustomizationId(
  format: PeppolCustomizationFormat,
  processType: PeppolProcessType = 'billing',
): string | undefined {
  if (format === 'ubl_bis3') {
    return processType === 'billing'
      ? 'urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0'
      : 'urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:selfbilling:3.0';
  }
  if (processType !== 'billing') {
    return undefined;
  }
  return {
    xrechnung: 'urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0',
    nlcius: 'urn:cen.eu:en16931:2017#compliant#urn:fdc:nen.nl:nlcius:v1.0',
    ubl_a_nz:
      'urn:cen.eu:en16931:2017#conformant#urn:fdc:peppol.eu:2017:poacc:billing:international:aunz:3.0',
    ubl_sg:
      'urn:cen.eu:en16931:2017#conformant#urn:fdc:peppol.eu:2017:poacc:billing:international:sg:3.0',
  }[format];
}

/** _can_export_selfbilling (account_edi_xml_ubl_bis3.py:50-52). */
export function canExportSelfbilling(selfbillingCustomizationId: string | undefined): boolean {
  return Boolean(selfbillingCustomizationId);
}

export interface RoutingIdentifierRef {
  readonly routingScheme?: string | null;
  readonly routingEndpoint?: string | null;
}

export const CHORUS_PRO_SIRET = '11000201100044';

/** _is_customer_behind_chorus_pro (account_edi_xml_ubl_bis3.py:35-38). */
export function isCustomerBehindChorusPro(customer: RoutingIdentifierRef): boolean {
  return Boolean(
    customer.routingScheme &&
    customer.routingEndpoint &&
    `${customer.routingScheme}:${customer.routingEndpoint}` === `0009:${CHORUS_PRO_SIRET}`,
  );
}

export interface EcosioSchematrons {
  readonly invoice: string;
  readonly credit_note: string;
}

/**
 * _export_invoice_ecosio_schematrons (account_edi_xml_cii_facturx.py:42-46):
 * the Factur-X CII schematron ids used by the validation.
 */
export function ciiEcosioSchematrons(): EcosioSchematrons {
  return { invoice: 'de.xrechnung:cii:2.2.0', credit_note: 'de.xrechnung:cii:2.2.0' };
}
