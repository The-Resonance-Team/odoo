// Ambient declarations for `bun:test`. This pure package declares only a type
// dependency, so it does not pull in @types/bun just to typecheck tests.
declare module 'bun:test' {
  export function describe(name: string, fn: () => void): void;

  export function test(name: string, fn: () => void): void;

  interface Matchers {
    toBe(expected: unknown): void;
    toEqual(expected: unknown): void;
    toHaveProperty(key: string): void;
    readonly not: Matchers;
  }

  export function expect<T>(actual: T): Matchers;
}
