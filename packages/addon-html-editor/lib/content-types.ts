// Pure port of the content type constants.
// Source: odoo-old/addons/html_editor/static/src/utils/content_types.js
// (commit 67611077d3ee).

export const CTYPES = {
  // Short for CONTENT_TYPES. Inline group.
  CONTENT: 1,
  SPACE: 2,
  // Block group.
  BLOCK_OUTSIDE: 4,
  BLOCK_INSIDE: 8,
  // Br group.
  BR: 16,
} as const;

export const CTGROUPS = {
  // Short for CONTENT_TYPE_GROUPS.
  INLINE: CTYPES.CONTENT | CTYPES.SPACE,
  BLOCK: CTYPES.BLOCK_OUTSIDE | CTYPES.BLOCK_INSIDE,
  BR: CTYPES.BR,
} as const;

export function ctypeToString(ctype: number): string | undefined {
  return Object.keys(CTYPES).find((key) => CTYPES[key as keyof typeof CTYPES] === ctype);
}
