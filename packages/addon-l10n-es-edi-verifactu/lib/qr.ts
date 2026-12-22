// AEAT QR code URL of a Veri*Factu record.
import type { RecordIdentifier } from './types';

const BARCODE_PATH = '/report/barcode/?barcode_type=QR';

/**
 * Python/werkzeug `quote_plus` with the default empty safe set: everything but letters,
 * digits and `_.-~` is percent-encoded and a space becomes `+`. `encodeURIComponent`
 * leaves `!'()*` alone, so those are encoded explicitly.
 */
export function quotePlus(value: string): string {
  return encodeURIComponent(value)
    .replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%20/g, '+');
}

/** werkzeug `url_encode` of an ordered mapping: `k=v` pairs joined by `&`, each quoted. */
export function urlEncode(params: Record<string, string>): string {
  return Object.entries(params)
    .map(([key, value]) => `${quotePlus(key)}=${quotePlus(value)}`)
    .join('&');
}

/**
 * `_get_qr_code_img_url` (verifactu_document.py:323-342): only a submission with a record
 * identifier has all the QR values (ImporteTotal included), and the barcode report is
 * reached with the double-encoded validation URL.
 */
export function qrCodeImgUrl(input: {
  recordIdentifier: RecordIdentifier | null;
  documentType: 'submission' | 'cancellation';
  endpointUrl: string;
}): string | null {
  const identifier = input.recordIdentifier;
  if (!identifier || input.documentType !== 'submission') return null;
  const urlParams = urlEncode({
    nif: identifier.IDEmisorFactura ?? '',
    numserie: identifier.NumSerieFactura ?? '',
    fecha: identifier.FechaExpedicionFactura ?? '',
    importe: identifier.ImporteTotal ?? '',
  });
  const url = quotePlus(`${input.endpointUrl}?${urlParams}`);
  return `${BARCODE_PATH}&value=${url}&barLevel=M&width=180&height=180`;
}
