// Parsing of the fiscal-device replies in l10n_ke_cu_responses
// (l10n_ke_edi_tremol/models/account_move.py:293-308). The ORM browse/update is
// out of scope; the extracted field values are returned instead.

/** One reply object sent by the device proxy (the `responses` argument). */
export interface KeCuDeviceResponse {
  readonly moveId: number | string;
  readonly serialNumber: string;
  readonly replies: readonly string[];
}

/** The `l10n_ke_cu_*` values the Odoo method writes on the move. */
export interface KeCuResponseFields {
  readonly moveId: number;
  readonly serialNumber: string;
  readonly invoiceNumber: string;
  readonly qrCode: string;
  /** The signing datetime, as the UTC ISO string the Datetime field stores. */
  readonly signedAtIso: string;
}

/** A malformed device reply; Odoo raises IndexError/ValueError here. */
export class KeCuResponseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'KeCuResponseError';
  }
}

function parseMoveId(value: number | string): number {
  const text = String(value);
  if (!/^[+-]?\d+$/.test(text)) {
    throw new KeCuResponseError(`invalid move_id ${text}`);
  }
  return Number.parseInt(text, 10);
}

/**
 * `datetime.strptime(value, '%d-%m-%Y %H:%M')` (account_move.py:307), which
 * accepts one- or two-digit day, month, hour and minute and validates the
 * calendar date. The naive datetime is treated as UTC, as the ORM does.
 */
function parseSignedAt(value: string): string {
  const match = /^(\d{1,2})-(\d{1,2})-(\d{4}) (\d{1,2}):(\d{1,2})$/.exec(value);
  if (!match) throw new KeCuResponseError(`invalid CU datetime ${JSON.stringify(value)}`);
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day ||
    date.getUTCHours() !== hour ||
    date.getUTCMinutes() !== minute
  ) {
    throw new KeCuResponseError(`invalid CU datetime ${JSON.stringify(value)}`);
  }
  return date.toISOString();
}

/**
 * `l10n_ke_cu_responses`
 * (l10n_ke_edi_tremol/models/account_move.py:293-308): the second-to-last
 * reply carries `<invoice number>;<QR code>` and the last one the device
 * datetime `DD-MM-YYYY HH:MM`.
 */
export function parseKeCuResponses(responses: readonly KeCuDeviceResponse[]): KeCuResponseFields[] {
  return responses.map((response) => {
    const replies = [...response.replies];
    if (replies.length < 2) {
      throw new KeCuResponseError(
        `expected at least 2 replies for move ${response.moveId}, got ${replies.length}`,
      );
    }
    const signedReply = replies[replies.length - 2];
    const parts = signedReply.split(';');
    if (parts.length < 2) {
      throw new KeCuResponseError(
        `signed reply has no ';' separator: ${JSON.stringify(signedReply)}`,
      );
    }
    return {
      moveId: parseMoveId(response.moveId),
      serialNumber: response.serialNumber,
      invoiceNumber: parts[0],
      qrCode: parts[1].trim(),
      signedAtIso: parseSignedAt(replies[replies.length - 1]),
    };
  });
}
