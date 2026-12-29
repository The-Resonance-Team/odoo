import { describe, expect, test } from 'bun:test';

import { CTGROUPS, CTYPES, ctypeToString } from '../client';

// Ported from odoo-old/addons/html_editor/static/src/utils/content_types.js
// (commit 67611077d3ee).

describe('content types', () => {
  test('individual flags are powers of two', () => {
    expect(CTYPES.CONTENT).toBe(1);
    expect(CTYPES.SPACE).toBe(2);
    expect(CTYPES.BLOCK_OUTSIDE).toBe(4);
    expect(CTYPES.BLOCK_INSIDE).toBe(8);
    expect(CTYPES.BR).toBe(16);
  });

  test('groups combine flags', () => {
    expect(CTGROUPS.INLINE).toBe(3);
    expect(CTGROUPS.BLOCK).toBe(12);
    expect(CTGROUPS.BR).toBe(16);
  });

  test('ctypeToString finds a single flag name', () => {
    expect(ctypeToString(CTYPES.CONTENT)).toBe('CONTENT');
    expect(ctypeToString(CTYPES.BR)).toBe('BR');
    expect(ctypeToString(CTGROUPS.INLINE)).toBeUndefined();
  });
});
