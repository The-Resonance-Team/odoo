// Pure port of the small editor helpers.
// Sources (commit 67611077d3ee):
//   utils/functions.js   weakMemoize
//   utils/tracking.js    trackOccurrences, trackOccurrencesPair
//   utils/resource.js    resourceSequenceSymbol, READ, withSequence

/** Memoize a function on its first argument, an object, with a WeakMap. */
export function weakMemoize<T extends object, U>(
  func: (arg: T, ...args: unknown[]) => U,
): (arg: T, ...args: unknown[]) => U {
  const cache = new WeakMap<T, U>();
  return (firstArg: T, ...args: unknown[]): U => {
    if (!cache.has(firstArg)) {
      cache.set(firstArg, func(firstArg, ...args));
    }
    return cache.get(firstArg) as U;
  };
}

/** Track whether a key has been seen before; true on its first occurrence. */
export function trackOccurrences(): (key: string) => boolean {
  const visited = new Set<string>();
  return (key: string): boolean => {
    if (visited.has(key)) {
      return false;
    }
    visited.add(key);
    return true;
  };
}

/** Track whether a pair of keys has been seen before; order matters. */
export function trackOccurrencesPair(): (a: string, b: string) => boolean {
  const visited = new Map<string, (key: string) => boolean>();
  return (a: string, b: string): boolean => {
    if (!visited.has(a)) {
      visited.set(a, trackOccurrences());
    }
    return (visited.get(a) as (key: string) => boolean)(b);
  };
}

export const resourceSequenceSymbol = Symbol('resourceSequence');

/** Sequence marker used with `withSequence` to run a resource handler first. */
export const READ = 0;

export interface ResourceWithSequence<T> {
  [resourceSequenceSymbol]: number;
  object: T;
}

export function withSequence<T>(sequenceNumber: number, object: T): ResourceWithSequence<T> {
  if (typeof sequenceNumber !== 'number') {
    throw new Error(
      `sequenceNumber must be a number. Got ${sequenceNumber} (${typeof sequenceNumber}).`,
    );
  }
  return {
    [resourceSequenceSymbol]: sequenceNumber,
    object,
  };
}
