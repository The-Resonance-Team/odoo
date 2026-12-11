// Small helpers shared by the deficit and excess planners of _apply_output.

export function sameSet(left: ReadonlySet<number>, right: ReadonlySet<number>): boolean {
  if (left.size !== right.size) return false;
  for (const value of left) if (!right.has(value)) return false;
  return true;
}

export function minimumDate(values: Iterable<Date>): Date {
  let result: Date | undefined;
  for (const value of values) {
    if (result === undefined || value.getTime() < result.getTime()) result = value;
  }
  if (result === undefined) throw new Error('minimumDate of an empty list');
  return result;
}
