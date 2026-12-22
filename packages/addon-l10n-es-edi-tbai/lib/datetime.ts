// TicketBAI date, time and float formatting.
// Source: odoo-old/addons/l10n_es_edi_tbai/models/l10n_es_edi_tbai_document.py:343-386.

import { floatRound } from '@odoo/pkg-currency/float-round';
import { floatRepr } from '@odoo/pkg-tax';

/**
 * `format_float` (l10n_es_edi_tbai_document.py:346-348): Odoo `float_round`
 * then `float_repr` at the requested precision.
 */
export function formatTbaiFloat(value: number, precisionDigits = 2): string {
  const rounded = floatRound(value, { precisionDigits });
  return floatRepr(rounded, precisionDigits);
}

/** The Europe/Madrid calendar parts of an instant, like `datetime.now(ZoneInfo('Europe/Madrid'))`. */
export function madridParts(date: Date): {
  day: number;
  month: number;
  year: number;
  hour: number;
  minute: number;
  second: number;
} {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((part) => part.type === type)?.value);
  return {
    day: read('day'),
    month: read('month'),
    year: read('year'),
    hour: read('hour'),
    minute: read('minute'),
    second: read('second'),
  };
}

/** `format_date`: `%d-%m-%Y` (l10n_es_edi_tbai_document.py:357). */
export function formatTbaiDate(date: Date): string {
  const { day, month, year } = madridParts(date);
  return `${String(day).padStart(2, '0')}-${String(month).padStart(2, '0')}-${year}`;
}

/** `format_time`: `%H:%M:%S` (l10n_es_edi_tbai_document.py:358). */
export function formatTbaiTime(date: Date): string {
  const { hour, minute, second } = madridParts(date);
  return [hour, minute, second].map((value) => String(value).padStart(2, '0')).join(':');
}
