// Bun and browsers provide these Web Platform globals at runtime. This pure
// package's tsconfig keeps lib to ESNext and declares no bun/node types, so the
// globals it actually uses are declared here instead of pulling in @types/bun.
declare const TextEncoder: {
  new (): { encode(input?: string): Uint8Array };
};

declare function btoa(data: string): string;
