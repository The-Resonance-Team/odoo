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
    toMatchObject(expected: unknown): void;
    toHaveProperty(path: string): void;
    toHaveLength(expected: number): void;
    toBeUndefined(): void;
    toContain(expected: unknown): void;
    toThrow(expected?: string | RegExp): void;
    readonly not: Matchers;
  }

  export function expect<T>(actual: T): Matchers;
}

declare class TextEncoder {
  encode(input?: string): Uint8Array;
}
declare class TextDecoder {
  constructor(label?: string);
  decode(input?: Uint8Array): string;
}

// Minimal ambient declarations for the fixture loading done in tests.
declare const Bun: {
  file(path: string): { arrayBuffer(): Promise<ArrayBuffer> };
};
interface ImportMeta {
  readonly dir: string;
}
