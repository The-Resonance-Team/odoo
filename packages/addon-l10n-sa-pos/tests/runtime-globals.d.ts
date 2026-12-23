// Ambient declarations for `bun:test` and the test-only Web Platform globals.
// This pure package declares no dependencies, so it does not pull in @types/bun
// just to typecheck tests.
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
    toHaveLength(expected: number): void;
    toContain(expected: string): void;
    toThrow(expected?: string | RegExp | (new (...args: never[]) => Error)): void;
    readonly not: Matchers;
  }

  export function expect<T>(actual: T): Matchers;
}

declare function atob(data: string): string;

declare const TextDecoder: {
  new (): { decode(input?: Uint8Array): string };
};
