// Ambient declarations for `bun:test`. This pure package declares no
// @types/bun dependency just to typecheck tests.
declare module 'bun:test' {
  export function describe(name: string, fn: () => void): void;
  export function test(name: string, fn: () => void | Promise<void>): void;

  interface Matchers {
    toBe(expected: unknown): void;
    toEqual(expected: unknown): void;
    toBeNull(): void;
    toBeUndefined(): void;
    toHaveLength(expected: number): void;
    toContain(expected: string): void;
    toThrow(expected?: unknown): void;
    toEndWith(expected: string): void;
    toMatchObject(expected: unknown): void;
    toBeCloseTo(expected: number, precision?: number): void;
    toBeInstanceOf(expected: unknown): void;
    readonly not: Matchers;
    resolves: Matchers;
    rejects: Matchers;
  }

  export function expect<T>(actual: T): Matchers;
}
