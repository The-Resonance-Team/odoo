// Ambient declarations for `bun:test`. This pure package declares no
// dev dependencies beyond the workspace packages it ports, so it does not pull
// in @types/bun just to typecheck tests.
declare module 'bun:test' {
  export function describe(name: string, fn: () => void): void;

  export function test(name: string, fn: () => void): void;

  export namespace test {
    function each<T>(cases: readonly T[]): (name: string, fn: (value: T) => void) => void;
  }

  interface Matchers {
    toBe(expected: unknown): void;
    toEqual(expected: unknown): void;
    toBeNull(): void;
    toBeUndefined(): void;
    toBeCloseTo(expected: number, digits?: number): void;
    toHaveLength(expected: number): void;
    toContain(expected: string): void;
    toThrow(expected?: string | RegExp | Error | (abstract new (...args: never[]) => Error)): void;
    toBeInstanceOf(expected: unknown): void;
    readonly not: Matchers;
  }

  export function expect<T>(actual: T): Matchers;
}
