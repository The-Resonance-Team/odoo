// Limits (C4): 4,096 characters, 1,000 nodes, depth 64, 50 ms. Each is tested alone, at the limit and one
// above; a violation is a typed error and never a value (not even the 0.0 of a ZeroDivisionError).
import { describe, expect, test } from 'bun:test';

import {
  MAX_AST_NODES,
  MAX_EVAL_MILLISECONDS,
  MAX_FORMULA_LENGTH,
  MAX_NESTING_DEPTH,
  checkFormula,
  checkFormulaAst,
  evaluateFormula,
  normalizeFormula,
} from '../formula';
import { CONTEXT, errorCode, run } from './formula-eval-helpers';

const minOfOnes = (count: number): string => `min(${Array(count).fill('1').join(',')})`;
const unaryChain = (depth: number): string => `${'-'.repeat(depth - 1)}1`;

describe('constants', () => {
  test('values', () => {
    expect([MAX_FORMULA_LENGTH, MAX_AST_NODES, MAX_NESTING_DEPTH, MAX_EVAL_MILLISECONDS]).toEqual([
      4096, 1000, 64, 50,
    ]);
  });
});

describe('formula length', () => {
  test('4096 characters are accepted, 4097 are formula_too_long', () => {
    expect(run('1'.repeat(4096)).startsWith('int:1111')).toBe(true);
    expect(errorCode('1'.repeat(4097))).toBe('formula_too_long');
  });
  test('the length is that of the stripped text', () => {
    expect(run(`${' '.repeat(10)}${'1'.repeat(4096)}\n\n`).startsWith('int:1111')).toBe(true);
    expect(errorCode(`${' '.repeat(10)}${'1'.repeat(4097)}`)).toBe('formula_too_long');
  });
  test('it is checked before tokenizing: a text that is not Python is too long, not a syntax error', () => {
    expect(errorCode('$'.repeat(4097))).toBe('formula_too_long');
    expect(errorCode('$'.repeat(4096))).toBe('invalid_formula');
  });
  test('checkFormula, checkFormulaAst and normalizeFormula apply it', () => {
    const long = '1'.repeat(4097);
    const code = (r: { ok: boolean; error?: { code: string } }) => (r.ok ? 'ok' : r.error?.code);
    expect(code(checkFormula(long))).toBe('formula_too_long');
    expect(code(checkFormulaAst(long))).toBe('formula_too_long');
    expect(code(normalizeFormula(long))).toBe('formula_too_long');
    expect(code(checkFormulaAst('1'.repeat(4096)))).toBe('ok');
  });
  test('a formula whose normalized text is longer than the limit is rejected at the save check', () => {
    const wide = `min(${Array(900).fill('1e1').join(',')})`;
    expect(wide.length).toBeLessThan(4096);
    const result = checkFormula(wide);
    expect(result.ok ? 'ok' : result.error.code).toBe('formula_too_long');
  });
});

describe('node count', () => {
  test('1000 nodes are accepted, 1001 are too_many_nodes', () => {
    // min(...) is a Call, the Name `min` and one Constant per argument.
    expect(run(minOfOnes(998))).toBe('int:1');
    expect(errorCode(minOfOnes(999))).toBe('too_many_nodes');
  });
  test('the other checks accept the 1000th node and reject the 1001st', () => {
    expect(checkFormulaAst(minOfOnes(998)).ok).toBe(true);
    expect(checkFormulaAst(minOfOnes(999)).ok).toBe(false);
    expect(normalizeFormula(minOfOnes(998)).ok).toBe(true);
    expect(normalizeFormula(minOfOnes(999)).ok).toBe(false);
  });
  test('the count comes before the validation: a rejected node kind past the limit is too_many_nodes', () => {
    expect(errorCode(`[${Array(1000).fill('1').join(',')}]`)).toBe('too_many_nodes');
  });
});

describe('nesting depth', () => {
  test('depth 64 is accepted, 65 is nesting_too_deep', () => {
    expect(run(unaryChain(64))).toBe('int:-1');
    expect(errorCode(unaryChain(65))).toBe('nesting_too_deep');
  });
  test('a chain of left-associative operators nests too', () => {
    expect(run(`1${'+1'.repeat(62)}`)).toBe('int:63');
    expect(errorCode(`1${'+1'.repeat(64)}`)).toBe('nesting_too_deep');
  });
  test('parentheses add no depth', () => {
    expect(run(`${'('.repeat(100)}1${')'.repeat(100)}`)).toBe('int:1');
  });
  test('a very long chain stops early and does not exhaust the stack', () => {
    expect(errorCode('-'.repeat(4000) + '1')).toBe('nesting_too_deep');
    expect(errorCode('not '.repeat(1000) + '1')).toBe('nesting_too_deep');
    expect(errorCode('1' + '**1'.repeat(1300))).toBe('nesting_too_deep');
    expect(errorCode('('.repeat(150) + '-'.repeat(1000) + '1' + ')'.repeat(150))).toBe(
      'nesting_too_deep',
    );
  });
  test('the other checks apply it', () => {
    expect(checkFormulaAst(unaryChain(64)).ok).toBe(true);
    expect(checkFormulaAst(unaryChain(65)).ok).toBe(false);
    expect(normalizeFormula(unaryChain(65)).ok).toBe(false);
  });
});

describe('evaluation time', () => {
  test('a clock that jumps 51 ms makes the evaluation fail, with no value', () => {
    let now = 0;
    const clock = () => {
      const value = now;
      now = 51;
      return value;
    };
    const result = evaluateFormula('1 + 2', CONTEXT, { clock });
    expect(result).toEqual({
      ok: false,
      error: { code: 'evaluation_timeout', params: { limit: 50 } },
    });
  });
  test('the timeout is never the 0.0 of a ZeroDivisionError', () => {
    let now = 0;
    const clock = () => {
      const value = now;
      now = 51;
      return value;
    };
    expect(run('1 / 0', CONTEXT, { clock })).toBe('error:evaluation_timeout');
  });
  test('exactly 50 ms is accepted', () => {
    let calls = 0;
    const clock = () => (calls++ === 0 ? 1000 : 1050);
    expect(run('1 + 2', CONTEXT, { clock })).toBe('int:3');
  });
  test('a timeout during a later operation is detected, not only at the start', () => {
    let calls = 0;
    const clock = () => (calls++ < 5 ? 0 : 51);
    expect(run('1 + 2 + 3 + 4 + 5', CONTEXT, { clock })).toBe('error:evaluation_timeout');
  });
  test('without a clock only the structural limits apply', () => {
    expect(run('1 + 2')).toBe('int:3');
  });
});
