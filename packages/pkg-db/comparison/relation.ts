/** Keep schema-qualified names unambiguous when an identifier contains a dot. */
export function relationName(schema: string, name: string): string {
  const part = (value: string): string =>
    /[."]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
  return `${part(schema)}.${part(name)}`;
}
