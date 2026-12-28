export const SUCCESS_MESSAGE = 'The test was passed successfully';

export function orderColumns(
  item: Record<string, unknown>,
  cols?: readonly string[] | null,
): Array<[string, unknown]> {
  const ordered = cols && cols.length > 0 ? [...cols] : Object.keys(item);
  const out: Array<[string, unknown]> = [];
  for (const col of ordered) {
    if (Object.prototype.hasOwnProperty.call(item, col)) {
      out.push([col, item[col]]);
    }
  }
  return out;
}

export function formatTestResultItem(
  item: unknown,
  columnOrder?: readonly string[] | null,
): string {
  if (item !== null && typeof item === 'object' && !Array.isArray(item)) {
    return orderColumns(item as Record<string, unknown>, columnOrder)
      .map(([key, value]) => `${key}: ${String(value)}`)
      .join(', ');
  }
  return String(item);
}

export function normalizeTestResults(
  result: unknown,
  columnOrder?: readonly string[] | null,
  successMessage: string = SUCCESS_MESSAGE,
): string[] {
  const items: unknown[] =
    Array.isArray(result) || result instanceof Set
      ? Array.from(result as Iterable<unknown>)
      : [result];
  if (items.length === 0) {
    return [successMessage];
  }
  return items.map((item) => formatTestResultItem(item, columnOrder));
}
