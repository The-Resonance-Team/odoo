// Pure MyInvois QR payload decisions.
// Source: odoo-old/addons/l10n_my_edi/models/myinvois_document.py:693-718
// The barcode image rendering, data URI and HTTP exception stay in the caller.

/** The QR portal host: production or pre-production. */
export function myinvoisPortalHost(ediMode: string): string {
  return ediMode === 'prod' ? 'myinvois.hasil.gov.my' : 'preprod.myinvois.hasil.gov.my';
}

/** The QR payload of `_generate_myinvois_qr_code`, null without a long id (only valid invoices have one). */
export function myinvoisQrValue(input: {
  readonly ediMode: string;
  readonly externalUuid?: string | null;
  readonly documentLongId?: string | null;
}): string | null {
  if (!input.documentLongId) {
    return null;
  }
  return `https://${myinvoisPortalHost(input.ediMode)}/${input.externalUuid}/share/${input.documentLongId}`;
}
