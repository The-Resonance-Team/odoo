// Small Python-string helpers used by the e-waybill port.

/**
 * Python's `value[:limit]` slices code points; JavaScript slices UTF-16 code
 * units. Used wherever Odoo truncates a Char (`name[:100]`, `street[:120]`).
 */
export function truncateCodePoints(value: string, limit: number): string {
  return Array.from(value).slice(0, limit).join('');
}
