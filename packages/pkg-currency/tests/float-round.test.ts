import { describe, expect, it } from 'bun:test';

import { floatCompare, floatIsZero, floatRound, type RoundingMethod } from '../float-round';

import vectors from './fixtures/float-round-vectors.json';

// Vectors are a copy of the addon-uom oracle fixture (float_utils.py results);
// methodCases were produced by running odoo/tools/float_utils.py directly.
interface FloatCase {
  id: string;
  op: string;
  args: {
    value?: number;
    left?: number;
    right?: number;
    precisionDigits?: number;
    precisionRounding?: number;
    roundingMethod?: RoundingMethod;
  };
  expected: number | boolean;
}

interface ErrorCase {
  id: string;
  op: string;
  args: FloatCase['args'];
  message: string;
}

interface MethodCase {
  mode: 'digits' | 'rounding';
  method: RoundingMethod;
  value: number;
  precision: number;
  expected: number;
}

function run(testCase: FloatCase): number | boolean {
  const { args } = testCase;
  switch (testCase.op) {
    case 'floatRound':
      return floatRound(args.value as number, {
        precisionDigits: args.precisionDigits,
        precisionRounding: args.precisionRounding,
        roundingMethod: args.roundingMethod,
      });
    case 'floatIsZero':
      return floatIsZero(args.value as number, {
        precisionDigits: args.precisionDigits,
        precisionRounding: args.precisionRounding,
      });
    case 'floatCompare':
      return floatCompare(args.left as number, args.right as number, {
        precisionDigits: args.precisionDigits,
      });
    default:
      throw new Error(`unhandled op ${testCase.op}`);
  }
}

describe('float_utils.py vectors through the pkg-currency entry', () => {
  for (const testCase of vectors.floatCases as unknown as FloatCase[]) {
    it(`${testCase.id}`, () => {
      expect(run(testCase)).toBe(testCase.expected);
    });
  }

  for (const testCase of (vectors.errorCases as unknown as ErrorCase[]).filter(
    (item) => item.op === 'floatRound',
  )) {
    it(`${testCase.id} throws`, () => {
      let message: string | null = null;
      try {
        run(testCase as unknown as FloatCase);
      } catch (error) {
        message = error instanceof Error ? error.message : String(error);
      }
      expect(message).not.toBeNull();
      if (testCase.message.includes('float division by zero')) {
        expect(message).toContain('float division by zero');
      } else {
        expect(message).toBe(testCase.message);
      }
    });
  }
});

describe('rounding methods with precision_digits and precision_rounding', () => {
  for (const testCase of vectors.methodCases as unknown as MethodCase[]) {
    it(`${testCase.method} ${testCase.mode} ${testCase.value}`, () => {
      const options =
        testCase.mode === 'digits'
          ? { precisionDigits: testCase.precision, roundingMethod: testCase.method }
          : { precisionRounding: testCase.precision, roundingMethod: testCase.method };
      expect(floatRound(testCase.value, options)).toBe(testCase.expected);
    });
  }
});
