export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

export function countryCodeWithAliases(
  xmlid: string,
  aliases: Readonly<Record<string, string>>,
): string | null {
  const code = countryCodeOf(xmlid);
  return code === null ? null : (aliases[code] ?? code);
}

export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

export function translated(base: string, extra: string): { en_US?: string } {
  const text = base || extra;
  return text ? { en_US: text } : {};
}

export function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}
