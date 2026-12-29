declare module 'bun:test' {
  export const describe: (name: string, fn: () => void) => void;
  export const test: (name: string, fn: () => void | Promise<void>) => void;
  interface Matchers {
    toBe(expected: unknown): void;
    toEqual(expected: unknown): void;
    toContainEqual(expected: unknown): void;
    toThrow(expected?: unknown): void;
    readonly not: Matchers;
  }
  export const expect: (value: unknown) => Matchers;
}
