// Pure port of the certificate QR payload of Odoo 20's l10n_pl_edi_offline.
//
// Source: odoo-old/addons/l10n_pl_edi_offline/models/account_move.py
//   _l10n_pl_edi_generate_certificate_qr_link (:158-187), the guards and path
//
// The private-key signature, the QR image and the report rendering stay out of
// scope; the host and the invoice hash come from the parent l10n_pl_edi port.

export interface CertificateQrPathInput {
  /** _l10n_pl_edi_get_qr_host of the parent addon, without the URL scheme. */
  readonly host: string;
  readonly hasCertificate: boolean;
  readonly hasPrivateKey: boolean;
  /** _l10n_pl_edi_get_qr_hash: the urlsafe base64 SHA-256 of the frozen XML. */
  readonly invoiceHash: string;
  /** The seller NIP read from the XML, Podmiot1/DaneIdentyfikacyjne/NIP. */
  readonly sellerNip: string | null;
  /** The company VAT compacted to digits, stdnum.pl.nip.compact(company.vat). */
  readonly companyNip: string;
  /** certificate.serial_number, a decimal integer string. */
  readonly serialNumber: string;
}

/**
 * _l10n_pl_edi_generate_certificate_qr_link (account_move.py:158-187): the
 * signed path 'host/certificate/Nip/{company}/{seller}/{serial}/{hash}' with
 * the certificate serial as 16 uppercase hexadecimal digits. Returns the empty
 * string when the certificate, its private key, the invoice hash or the seller
 * NIP is missing, like Odoo. The signature and the https URL prefix are not
 * built here.
 */
export function certificateQrPath(input: CertificateQrPathInput): string {
  if (!input.hasCertificate || !input.hasPrivateKey || !input.invoiceHash) {
    return '';
  }
  if (!input.sellerNip) {
    return '';
  }
  if (!/^\d+$/.test(input.serialNumber)) {
    // Odoo's int() raises ValueError for anything but a decimal integer.
    throw new Error(`Invalid certificate serial number: ${input.serialNumber}`);
  }
  const serial = BigInt(input.serialNumber).toString(16).toUpperCase().padStart(16, '0');
  return `${input.host}/certificate/Nip/${input.companyNip}/${input.sellerNip}/${serial}/${input.invoiceHash}`;
}
