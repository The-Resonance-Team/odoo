// Asia/Riyadh datetime handling for ZATCA.
// Source: odoo-old/addons/l10n_sa_edi/models/l10n_sa_edi_document.py
//   _l10n_sa_get_zatca_datetime :92-93
// odoo-old/addons/l10n_sa_edi/models/account_edi_xml_ubl_21_zatca.py:56-59
//   (issue date/time)
// odoo-old/addons/l10n_sa_edi/models/zatca_ubl_mixin.py:442-453
//   (_export_invoice_filename)
// Odoo converts a naive UTC datetime with `fields.Datetime.context_timestamp`
// in the Asia/Riyadh timezone; Riyadh has a fixed UTC+3 offset and no DST.

const RIYADH_OFFSET_MINUTES = 3 * 60;

export interface RiyadhDateTimeParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
}

/**
 * _l10n_sa_get_zatca_datetime (l10n_sa_edi_document.py:92-93): a UTC instant
 * seen from Asia/Riyadh. The date parts come from Intl; the fixed offset is
 * the documented Riyadh one.
 */
export function riyadhParts(instant: Date): RiyadhDateTimeParts {
  const shifted = new Date(instant.getTime() + RIYADH_OFFSET_MINUTES * 60_000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
  };
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * Format a UTC instant in Asia/Riyadh; `separator` is Odoo's strftime
 * separator between the date and the time (`'T'` for invoice issue fields,
 * `' '` for the QR code timestamp).
 */
export function formatRiyadh(instant: Date, separator = ' '): string {
  const parts = riyadhParts(instant);
  return (
    `${parts.year}-${pad(parts.month)}-${pad(parts.day)}` +
    `${separator}${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}`
  );
}

/** Odoo's `%Y%m%dT%H%M%S` stamp used in ZATCA file names (zatca_ubl_mixin.py:449). */
export function riyadhFileStamp(instant: Date): string {
  const parts = riyadhParts(instant);
  return (
    `${parts.year}${pad(parts.month)}${pad(parts.day)}T` +
    `${pad(parts.hour)}${pad(parts.minute)}${pad(parts.second)}`
  );
}
