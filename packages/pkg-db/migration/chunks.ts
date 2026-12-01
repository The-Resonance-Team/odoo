/** Bound query and insert parameter counts without truncating a batch. */
export function chunks<T>(items: readonly T[], size = 500): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  );
}

/** Bound parameter count and encoded bytes while keeping each value intact. */
export function lookupChunks(values: readonly string[]): string[][] {
  const result: string[][] = [];
  let group: string[] = [];
  let bytes = 0;
  values.forEach((value) => {
    const size = Buffer.byteLength(JSON.stringify(value), 'utf8');
    if (group.length && (group.length === 500 || bytes + size > 64_000)) {
      result.push(group);
      group = [];
      bytes = 0;
    }
    group.push(value);
    bytes += size;
  });
  if (group.length) result.push(group);
  return result;
}
