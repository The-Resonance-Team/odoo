// Ambient declarations for `bun:test`. This pure package declares no
// dependencies, so it does not pull in @types/bun just to typecheck tests.
declare module 'bun:test' {
  export function describe(name: string, fn: () => void): void;

  export function test(name: string, fn: () => void): void;

  interface Matchers {
    toBe(expected: unknown): void;
    toEqual(expected: unknown): void;
    toBeNull(): void;
    toBeUndefined(): void;
    toBeInstanceOf(expected: unknown): void;
    toContain(expected: unknown): void;
    toMatchObject(expected: unknown): void;
    toHaveLength(expected: number): void;
    toThrow(expected?: string | RegExp): void;
    readonly not: Matchers;
  }

  export function expect<T>(actual: T): Matchers;
}
