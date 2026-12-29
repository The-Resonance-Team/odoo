// Web Platform globals Bun provides at runtime. This pure package declares no
// bun/node types, so the globals it actually uses are declared here.
declare const TextEncoder: {
  new (): { encode(input?: string): Uint8Array };
};
