// ZATCA Phase 1 QR payload for POS receipts.
//
// Sources (Odoo 20 @ 67611077d3ee):
// - odoo-old/addons/l10n_sa_pos/receipt/pos_order_receipt.py:21-55
// - odoo-old/addons/l10n_sa_pos/static/src/app/utils/qr.js:3-30 and 52-58
//
// The ORM fields, the ZXing barcode writer and the DOM stay in the caller:
// these functions take plain values and return the TLV payload or the SVG
// attributes the renderer sets.

/** The zone the ZATCA timestamp is expressed in (qr.js:8). */
export const SAUDI_TIME_ZONE = 'Asia/Riyadh';

/** The five Phase 1 TLV fields, in tag order. */
export type ZatcaQrValues = {
  sellerName: string;
  vat: string;
  timestamp: string;
  amountTotal: string;
  amountTax: string;
};

const MAX_TLV_LENGTH = 0xff;

/**
 * `_compute_qr_code_field` (pos_order_receipt.py:50-55, qr.js:52-58): one tag
 * byte, one byte holding the UTF-8 byte length, then the UTF-8 bytes.
 *
 * The length is a single byte, so Python raises OverflowError above 255
 * bytes; the port raises RangeError instead of the JS source's silent
 * truncation modulo 256.
 */
export function encodeZatcaField(tag: number, value: string): number[] {
  if (!Number.isInteger(tag) || tag < 0 || tag > 0xff) {
    throw new RangeError(`ZATCA TLV tag must be one byte, got ${tag}`);
  }
  const bytes = new TextEncoder().encode(value);
  if (bytes.length > MAX_TLV_LENGTH) {
    throw new RangeError(
      `ZATCA TLV value of tag ${tag} is ${bytes.length} bytes; the one-byte length caps it at 255`,
    );
  }
  return [tag, bytes.length, ...bytes];
}

/**
 * Payload assembly of `compute_sa_qr_code` / `computeSAQRCode`
 * (pos_order_receipt.py:30-48, qr.js:12-29): tags 1-5 in order, standard
 * base64 with padding (btoa / base64.b64encode).
 */
export function zatcaQrPayload(values: ZatcaQrValues): string {
  const bytes = [
    ...encodeZatcaField(1, values.sellerName),
    ...encodeZatcaField(2, values.vat),
    ...encodeZatcaField(3, values.timestamp),
    ...encodeZatcaField(4, values.amountTotal),
    ...encodeZatcaField(5, values.amountTax),
  ];
  return btoa(String.fromCharCode(...bytes));
}

function timestampPart(parts: Intl.DateTimeFormatPart[], type: string): string {
  return parts.find((part) => part.type === type)?.value ?? '';
}

/**
 * `formatDateTime(date, { tz: 'Asia/Riyadh', format: 'MM/dd/yyyy, HH:mm:ss' })`
 * (qr.js:7-10) and
 * `astimezone(ZoneInfo('Asia/Riyadh')).strftime('%m/%d/%Y, %H:%M:%S')`
 * (pos_order_receipt.py:27-28): the Riyadh wall clock (UTC+3, no DST),
 * month/day/year and 24-hour time, every field two digits except the year.
 */
export function formatZatcaTimestamp(date: Date, timeZone: string = SAUDI_TIME_ZONE): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const year = timestampPart(parts, 'year').padStart(4, '0');
  const month = timestampPart(parts, 'month');
  const day = timestampPart(parts, 'day');
  const hour = timestampPart(parts, 'hour');
  const minute = timestampPart(parts, 'minute');
  const second = timestampPart(parts, 'second');
  return `${month}/${day}/${year}, ${hour}:${minute}:${second}`;
}

/**
 * `computeSAQRCode` (qr.js:3-30): the POS client payload. The totals are
 * numbers, stringified with `Number.prototype.toString` (qr.js:15-16).
 */
export function computeSaQrCode(
  name: string,
  vat: string,
  date: Date,
  amountTotal: number,
  amountTax: number,
): string {
  return zatcaQrPayload({
    sellerName: name,
    vat,
    timestamp: formatZatcaTimestamp(date),
    amountTotal: amountTotal.toString(),
    amountTax: amountTax.toString(),
  });
}

/**
 * `compute_sa_qr_code` (pos_order_receipt.py:21-48): the server-side receipt
 * payload. The totals are already-formatted strings because Odoo passes
 * `str(amount_total)` of its Monetary float (lines 34-35); that Python repr is
 * the ORM boundary, not part of the TLV encoding. The VAT falls back to the
 * empty string (line 32).
 */
export function computeSaReceiptQrCode(
  name: string,
  vat: string | false | null | undefined,
  date: Date,
  amountTotal: string,
  amountTax: string,
): string {
  return zatcaQrPayload({
    sellerName: name,
    vat: vat || '',
    timestamp: formatZatcaTimestamp(date),
    amountTotal,
    amountTax,
  });
}

/** The SVG attributes `renderQRCodeDataURL` sets (qr.js:41-50). */
export type QrSvgAttributes = {
  viewBox: string;
  width: number;
  height: number;
  shapeRendering: 'crispEdges';
};

/**
 * `renderQRCodeDataURL` attribute decisions (qr.js:41-50): ZXing's natural-size
 * SVG is rescaled through a viewBox so the printed code keeps the requested
 * size whatever the payload length, and module edges stay crisp.
 *
 * The ZXing writer, the DOM and the data-URL serialization are out of scope.
 */
export function qrSvgAttributes(
  naturalWidth: number,
  naturalHeight: number,
  size: number,
): QrSvgAttributes {
  return {
    viewBox: `0 0 ${naturalWidth} ${naturalHeight}`,
    width: size,
    height: size,
    shapeRendering: 'crispEdges',
  };
}
