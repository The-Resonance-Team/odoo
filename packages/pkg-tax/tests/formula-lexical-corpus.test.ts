// The lexical corpus is deterministic and stays inside what the parser handles without throwing.
import { describe, expect, test } from 'bun:test';

import { parseFormula } from '../formula';
import { lexicalCorpus } from './formula-lexical-corpus';

describe('lexical corpus', () => {
  const corpus = lexicalCorpus();

  test('is the same on every call and has 120 distinct formulas', () => {
    expect(lexicalCorpus()).toEqual(corpus);
    expect(corpus).toHaveLength(120);
    expect(new Set(corpus).size).toBe(120);
  });

  test('parses or rejects every formula with a typed result, without \\N escapes', () => {
    let accepted = 0;
    for (const text of corpus) {
      expect(text).not.toContain('\\N');
      const result = parseFormula(text);
      if (result.ok) accepted++;
      else expect(result.error.code).toBe('invalid_formula');
    }
    expect(accepted).toBeGreaterThan(20);
    expect(accepted).toBeLessThan(100);
  });

  test('first formulas are fixed (a change breaks the capture script that mirrors this file)', () => {
    expect(corpus.slice(0, 3)).toEqual(['\nbase + min', '(\n1 @ 1e-3)', '(\n1 @ 1e-3)_']);
  });
});
