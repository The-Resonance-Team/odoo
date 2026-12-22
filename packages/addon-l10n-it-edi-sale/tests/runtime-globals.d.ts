// Ambient declarations for `bun:test`. This pure package declares no
// @types/bun dependency just to typecheck tests.
declare module 'bun:test' {
  export function describe(name: string, fn: () => void): void;

  export function test(name: string, fn: () => void): void;

  interface Matchers {
    toBe(expected: unknown): void;
    toEqual(expected: unknown): void;
    toBeNull(): void;
    toBeUndefined(): void;
    toHaveLength(expected: number): void;
    readonly not: Matchers;
  }

  export function expect<T>(actual: T): Matchers;
}
