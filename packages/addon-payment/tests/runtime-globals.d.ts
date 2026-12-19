// Ambient declarations for `bun:test`. This pure package does not pull in
// @types/bun just to typecheck tests.
declare module 'bun:test' {
  export function describe(name: string, fn: () => void): void;

  export function test(name: string, fn: () => void): void;

  export namespace test {
    function each<T>(cases: readonly T[]): (name: string, fn: (value: T) => void) => void;
  }

  interface Matchers {
    toBe(expected: unknown): void;
    toEqual(expected: unknown): void;
    toBeTruthy(): void;
    toBeFalsy(): void;
    toBeNull(): void;
    toBeUndefined(): void;
    toBeDefined(): void;
    toBeGreaterThan(expected: number): void;
    toBeLessThan(expected: number): void;
    toBeCloseTo(expected: number, precision?: number): void;
    toHaveLength(expected: number): void;
    toContain(expected: unknown): void;
    toMatchObject(expected: object): void;
    toHaveProperty(key: string): void;
    toThrow(expected?: string | RegExp | (abstract new (...args: never[]) => Error)): void;
    readonly not: Matchers;
  }

  export function expect<T>(actual: T): Matchers;
}
