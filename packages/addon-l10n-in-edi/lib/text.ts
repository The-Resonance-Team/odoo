// Small Python-string helpers used by the l10n_in_edi port.

/**
 * Python's `value[:limit]` slices code points; JavaScript slices UTF-16 code
 * units. Used wherever Odoo truncates a Char (`label[:300]`).
 */
export function truncateCodePoints(value: string, limit: number): string {
  return Array.from(value).slice(0, limit).join('');
}
