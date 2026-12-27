// Ambient declarations for `bun:test` and the minimal Bun globals used by
// this pure package. It does not pull in @types/bun just to typecheck.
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
    toBeNull(): void;
    toBeUndefined(): void;
    toHaveLength(expected: number): void;
    toContain(expected: string): void;
    toMatch(expected: RegExp): void;
    toThrow(expected?: string | RegExp): void;
    readonly not: Matchers;
  }

  export function expect<T>(actual: T): Matchers;
}

declare const Bun: {
  CryptoHasher: new (algorithm: 'sha1') => {
    update(data: string | Uint8Array): void;
    digest(encoding: 'hex'): string;
  };
};
