// Ambient declarations for `bun:test`. This pure package does not pull in
// @types/bun just to typecheck tests.
// TextEncoder is a runtime global in Bun but not part of the ESNext lib.
declare class TextEncoder {
  encode(input?: string): Uint8Array;
}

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
    toBeInstanceOf(expected: unknown): void;
    toHaveLength(expected: number): void;
    toContain(expected: string): void;
    toThrow(expected?: string | RegExp): void;
    readonly not: Matchers;
  }

  export function expect<T>(actual: T): Matchers;
}
