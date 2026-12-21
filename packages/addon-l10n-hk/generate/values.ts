/** CSV cell helpers mirroring Odoo's ORM import defaults. */
export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** Odoo translated column: `name` is en_US, `name@zh_HK` the Chinese value. */
export function translated(
  record: Record<string, string>,
  column: string,
  langs: readonly string[],
): { en_US?: string; zh_HK?: string } {
  const out: { en_US?: string; zh_HK?: string } = {};
  const base = record[column] ?? '';
  if (base) out.en_US = base;
  for (const lang of langs) {
    const value = record[`${column}@${lang}`] ?? '';
    if (value) out.zh_HK = value;
  }
  return out;
}

export function splitList(value: string, separator: string): readonly string[] {
  if (!value) return [];
  return value.split(separator).filter((part) => part !== '');
}

export function intOf(value: string): number | null {
  return value === '' ? null : Number(value);
}
