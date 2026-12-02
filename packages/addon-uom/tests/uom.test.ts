import { describe, expect, test } from 'bun:test';

import { floatRound, roundProductUnit } from '../index';

import {
  errorCases,
  floatCases,
  runErrorCase,
  runFloatCase,
  runUomCase,
  uomCases,
} from './oracle-adapter';
import type { ErrorCase, OracleCase } from './oracle-adapter';

// DIRECT float cases come from Odoo's float_utils.py; UOM cases use
// source-transcribed shims. Real UomUom method cases live in boundaries.test.ts.
describe('Odoo 20 float_* direct-source oracle', () => {
  test.each(floatCases)('$id %#', (testCase: OracleCase) => {
    expect(runFloatCase(testCase)).toBe(testCase.expected);
  });
});

describe('Odoo 20 uom.uom source-transcribed shim oracle', () => {
  test.each(uomCases)('$id %#', (testCase: OracleCase) => {
    expect(runUomCase(testCase)).toBe(testCase.expected);
  });
});

describe('fail-closed guards', () => {
  test.each(errorCases)('$id %#', (testCase: ErrorCase) => {
    const actual = runErrorCase(testCase);
    expect(actual).not.toBeNull();
    if (testCase.message.includes('float division by zero')) {
      expect(actual).toContain('float division by zero');
    } else if (testCase.op === 'computePrice') {
      // TypeScript has no AssertionError; the empty-record text is synthetic.
      expect(actual).toContain('Expected singleton');
    } else {
      expect(actual).toBe(testCase.message);
    }
  });

  test('missing precision throws instead of guessing', () => {
    expect(() => floatRound(1.2)).toThrow('exactly one of precision_digits');
  });
});

describe('observable signed zero', () => {
  test('HALF-UP keeps negative zero but DOWN loses it', () => {
    expect(Object.is(roundProductUnit(-0.004, 2, 'HALF-UP'), -0)).toBe(true);
    expect(Object.is(roundProductUnit(-0.004, 2, 'DOWN'), 0)).toBe(true);
  });
});
