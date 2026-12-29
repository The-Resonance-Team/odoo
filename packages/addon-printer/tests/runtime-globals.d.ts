// Ambient declarations for `bun:test`. This pure package declares no
// dependencies, so it does not pull in @types/bun just to typecheck tests.
declare module 'bun:test' {
  export function describe(name: string, fn: () => void): void;

  export function test(name: string, fn: () => void): void;

  interface Matchers {
    toBe(expected: unknown): void;
    toEqual(expected: unknown): void;
    toBeNull(): void;
    toBeInstanceOf(expected: new (...args: never[]) => unknown): void;
    toHaveLength(expected: number): void;
    toContain(expected: string): void;
    toThrow(expected?: string | RegExp | (new (...args: never[]) => Error)): void;
    readonly not: Matchers;
  }

  export function expect<T>(actual: T): Matchers;
}
