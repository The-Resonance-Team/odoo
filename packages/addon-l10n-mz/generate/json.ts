/**
 * Deterministic pretty-printer for the generated JSON bundles. It mirrors the
 * repository formatter's shape for this data (2-space indent; arrays of
 * primitives inline when the array itself fits the 80-column width, everything
 * else expanded), so the checked-in bundles are already formatted without
 * running the formatter after generation.
 */
const PRINT_WIDTH = 80;

const isPrimitive = (value: unknown): boolean =>
  value === null ||
  typeof value === 'string' ||
  typeof value === 'number' ||
  typeof value === 'boolean';

const compact = (value: unknown): string => JSON.stringify(value);

export function formatJson(value: unknown, indent = 0): string {
  const pad = ' '.repeat(indent);
  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    const inline = `[${value.map(compact).join(', ')}]`;
    if (value.every(isPrimitive) && inline.length <= PRINT_WIDTH) return inline;
    const items = value.map((item) => `${' '.repeat(indent + 2)}${formatJson(item, indent + 2)}`);
    return `[\n${items.join(',\n')}\n${pad}]`;
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) return '{}';
    const rows = entries.map(
      ([key, item]) =>
        `${' '.repeat(indent + 2)}${JSON.stringify(key)}: ${formatJson(item, indent + 2)}`,
    );
    return `{\n${rows.join(',\n')}\n${pad}}`;
  }
  return JSON.stringify(value);
}
