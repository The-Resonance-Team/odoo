export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** xmlid like base.ee -> country code EE (upper-cased last segment). */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

/** Odoo translated field: the msgid plus the et.po msgstr under et_EE. */
export function translated(base: string, estonian: string): { en_US?: string; et_EE?: string } {
  const out: { en_US?: string; et_EE?: string } = {};
  if (base) out.en_US = base;
  if (estonian) out.et_EE = estonian;
  return out;
}

export function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}
