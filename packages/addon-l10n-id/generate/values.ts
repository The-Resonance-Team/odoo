export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** CSV translations use the generic language key (`name@id`), not `id_ID`. */
export function translated(base: string, extra: string): { en_US?: string; id?: string } {
  const out: { en_US?: string; id?: string } = {};
  if (base) out.en_US = base;
  if (extra) out.id = extra;
  return out;
}

export function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}
