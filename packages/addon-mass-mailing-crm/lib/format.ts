// Pure port of Odoo 20 tools.misc.format_decimalized_number
// (odoo-old/odoo/tools/misc.py:1563-1579), used by
// mailing.mailing._prepare_statistics_email_values to render the lead count.
//
// Source: odoo-old/addons/mass_mailing_crm/models/mailing_mailing.py:63.

/**
 * Format a number to the nearest metric unit (k, M, G, T), dropping trailing
 * zeros when all visible decimals are null. Matches Odoo's %g formatting.
 */
export function formatDecimalizedNumber(number: number, decimal: number = 1): string {
  let value = number;
  for (const unit of ['', 'k', 'M', 'G']) {
    if (Math.abs(value) < 1000.0) {
      return formatWithUnit(value, decimal, unit);
    }
    value /= 1000.0;
  }
  return formatWithUnit(value, decimal, 'T');
}

function formatWithUnit(value: number, decimal: number, unit: string): string {
  const rounded = roundTo(value, decimal);
  const text = stripTrailingZeros(rounded.toFixed(decimal));
  return text + unit;
}

function roundTo(value: number, decimal: number): number {
  const factor = 10 ** decimal;
  return Math.round(value * factor) / factor;
}

function stripTrailingZeros(text: string): string {
  if (!text.includes('.')) return text;
  return text.replace(/\.?0+$/, '');
}
