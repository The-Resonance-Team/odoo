// Python value model: `+ - * /` and unary operators (C1 items 1-8 of the plan), through `evaluateFormula`.
import { describe, expect, test } from 'bun:test';

import { run } from './formula-eval-helpers';

function table(cases: readonly (readonly [string, string])[]): void {
  for (const [formula, expected] of cases) {
    test(formula, () => expect(run(formula)).toBe(expected));
  }
}

describe('ints are exact (BigInt)', () => {
  table([
    ['9007199254740993 + 0', 'int:9007199254740993'],
    ['9007199254740993 * 3', 'int:27021597764222979'],
    ['100000000000000000000000000000 - 1', 'int:99999999999999999999999999999'],
    ['0 * -1', 'int:0'],
    ['-0', 'int:0'],
    ['1_000 + 0x10', 'int:1016'],
  ]);
});

describe('float literals are correctly rounded', () => {
  table([
    ['1e999', 'float:Infinity'],
    ['-1e999', 'float:-Infinity'],
    ['1e-999', 'float:0.0'],
    ['-1e-999', 'float:-0.0'],
    ['5e-324', 'float:5e-324'],
    ['0.1 + 0.2', 'float:0.30000000000000004'],
    ['9007199254740993.0', 'float:9007199254740992.0'],
  ]);
});

describe('bool is an int', () => {
  table([
    ['True + 1', 'int:2'],
    ['True + True', 'int:2'],
    ['True / True', 'float:1.0'],
    ['-True', 'int:-1'],
    ['+True', 'int:1'],
    ['-False', 'int:0'],
    ['True * 2.5', 'float:2.5'],
    ['False - 1.5', 'float:-1.5'],
  ]);
});

describe('int mixed with float converts the int first', () => {
  table([
    ['1 + 2.5', 'float:3.5'],
    ['9007199254740993 + 0.0', 'float:9007199254740992.0'],
    ['9007199254740995 + 0.0', 'float:9007199254740996.0'],
    ['2 * 0.5', 'float:1.0'],
  ]);
  const huge = '1' + '0'.repeat(400);
  test('an int too large for a double is overflow_error', () => {
    expect(run(`${huge} + 0.0`)).toBe('error:overflow_error');
    expect(run(`0.0 * ${huge}`)).toBe('error:overflow_error');
    expect(run(`${huge} / 2.0`)).toBe('error:overflow_error');
  });
  test('an int that fits stays exact up to 1.7976931348623157e308', () => {
    expect(run(`1${'0'.repeat(308)} + 0.0`)).toBe(`float:1e+308`);
  });
});

describe('float arithmetic is IEEE', () => {
  table([
    ['1e308 * 10', 'float:Infinity'],
    ['1e308 + 1e308', 'float:Infinity'],
    ['1e999 - 1e999', 'float:nan'],
    ['0.0 * 1e999', 'float:nan'],
    ['0.0 * -1', 'float:-0.0'],
    ['0 * -1.0', 'float:-0.0'],
    ['-0.0 + 0.0', 'float:0.0'],
    ['-0.0 - 0.0', 'float:-0.0'],
    ['-0.0 * 1', 'float:-0.0'],
    ['-(0.0)', 'float:-0.0'],
    ['+(-0.0)', 'float:-0.0'],
  ]);
});

describe('division', () => {
  table([
    ['1 / 3', 'float:0.3333333333333333'],
    ['7 / 2', 'float:3.5'],
    ['-7 / 2', 'float:-3.5'],
    ['7 / -2', 'float:-3.5'],
    ['-7 / -2', 'float:3.5'],
    ['0 / -5', 'float:-0.0'],
    ['0 / 5', 'float:0.0'],
    ['9007199254740993 / 1', 'float:9007199254740992.0'],
    ['9007199254740993 / 3', 'float:3002399751580331.0'],
    ['100000000000000000000000000000 / 3', 'float:3.3333333333333333e+28'],
    ['1 / 1' + '0'.repeat(320), 'float:1e-320'],
    ['1 / 1' + '0'.repeat(310) + ' / 1', 'float:1e-310'],
    ['1 / 2.0', 'float:0.5'],
    ['1.0 / 2', 'float:0.5'],
    ['1 / 1e999', 'float:0.0'],
    ['1 / -1e999', 'float:-0.0'],
    ['1e999 / 1e999', 'float:nan'],
    ['1e999 / 2', 'float:Infinity'],
    ['(1e999 - 1e999) / 2', 'float:nan'],
    ['2 / (1e999 - 1e999)', 'float:nan'],
  ]);
  test('subnormal results are correctly rounded', () => {
    expect(run('1 / 1' + '0'.repeat(323))).toBe('float:1e-323');
    expect(run('1 / 2' + '0'.repeat(323))).toBe('float:5e-324');
    expect(run('-1 / 4' + '0'.repeat(323))).toBe('float:-5e-324');
    expect(run('-1 / 1' + '0'.repeat(324))).toBe('float:-0.0');
  });
  test('an int quotient beyond the double range is overflow_error', () => {
    expect(run(`1${'0'.repeat(400)} / 3`)).toBe('error:overflow_error');
    expect(run(`1${'0'.repeat(400)} / -3`)).toBe('error:overflow_error');
    expect(run(`1${'0'.repeat(400)} / 1${'0'.repeat(399)}`)).toBe('float:10.0');
  });
});

describe('ZeroDivisionError makes the result the float 0.0', () => {
  table([
    ['1 / 0', 'float:0.0'],
    ['1 / 0.0', 'float:0.0'],
    ['1 / -0.0', 'float:0.0'],
    ['1 / False', 'float:0.0'],
    ['0 / 0', 'float:0.0'],
    ['0.0 / 0.0', 'float:0.0'],
    ['(1e999 - 1e999) / 0', 'float:0.0'],
    ['5 + 1 / 0', 'float:0.0'],
    ['min(1, 1 / 0)', 'float:0.0'],
    ['1 < 2 < 1 / 0', 'float:0.0'],
    ['1 < 2 and 1 / 0', 'float:0.0'],
    ['1 or 1 / 0', 'int:1'],
    ['0 and 1 / 0', 'int:0'],
    ['1 > 2 > 1 / 0', 'bool:False'],
    ['None + 1 / 0', 'float:0.0'],
    ['1 / 0 + None', 'float:0.0'],
  ]);
});

describe('None', () => {
  table([
    ['None + 1', 'error:type_error'],
    ['1 + None', 'error:type_error'],
    ['None * None', 'error:type_error'],
    ['None / 1', 'error:type_error'],
    ['1 - None', 'error:type_error'],
    ['-None', 'error:type_error'],
    ['+None', 'error:type_error'],
    ['None / 0', 'error:type_error'],
    ['None', 'None'],
    ['product + 1', 'error:type_error'],
    ['-uom', 'error:type_error'],
  ]);
});
