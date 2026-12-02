// The validator kinds of `TaxFormulaValidator` (formula_utils.py:64-118), in `NodeVisitor` order, through
// `checkFormulaAst` (raw `check_formula`) and `checkFormula`. Each kind was confirmed by the formula-check vectors.
import { describe, expect, test } from 'bun:test';

import { checkFormula, checkFormulaAst } from '../formula';

function astError(formula: string): string {
  const result = checkFormulaAst(formula);
  return result.ok
    ? 'ok'
    : `${result.error.code}${Object.values(result.error.params)
        .map((v) => ` ${v}`)
        .join('')}`;
}

describe('node whitelist', () => {
  const operators: [string, string][] = [
    ['1 ** 2', 'Pow'],
    ['1 // 2', 'FloorDiv'],
    ['1 % 2', 'Mod'],
    ['1 @ 2', 'MatMult'],
    ['1 << 2', 'LShift'],
    ['1 >> 2', 'RShift'],
    ['1 | 2', 'BitOr'],
    ['1 ^ 2', 'BitXor'],
    ['1 & 2', 'BitAnd'],
    ['~1', 'Invert'],
    ['not 1', 'Not'],
    ['1 == 2', 'Eq'],
    ['1 != 2', 'NotEq'],
    ['1 in product', 'In'],
    ['1 not in product', 'NotIn'],
    ['1 is 2', 'Is'],
    ['1 is not 2', 'IsNot'],
  ];
  for (const [formula, node] of operators) {
    test(`${formula} names ${node}`, () => expect(astError(formula)).toBe(`invalid_node ${node}`));
  }

  const nodes: [string, string][] = [
    ['lambda: 1', 'Lambda'],
    ['(x := 1)', 'NamedExpr'],
    ['f"{1}"', 'JoinedStr'],
    ['1 if 2 else 3', 'IfExp'],
    ['[1]', 'List'],
    ['(1, 2)', 'Tuple'],
    ['{1}', 'Set'],
    ['{1: 2}', 'Dict'],
    ['[x for x in y]', 'ListComp'],
    ['(await 1)', 'Await'],
    ['(yield)', 'Yield'],
    ['product.x', 'Attribute'],
    ['min(1, *product)', 'Starred'],
  ];
  for (const [formula, node] of nodes) {
    test(`${formula} names ${node}`, () => expect(astError(formula)).toBe(`invalid_node ${node}`));
  }

  test('allowed operators pass', () => {
    expect(astError('1 + 2 - 3 * 4 / 5')).toBe('ok');
    expect(astError('1 < 2 <= 3 > 4 >= 5')).toBe('ok');
    expect(astError('-1 + +2')).toBe('ok');
    expect(astError('1 and 2 or 3')).toBe('ok');
  });
});

describe('visit order', () => {
  test('the first error in field order wins', () => {
    expect(astError('1 % x')).toBe('invalid_node Mod');
    expect(astError('x % 1')).toBe('unknown_identifier x');
    expect(astError('1 < 2 == x')).toBe('invalid_node Eq');
    expect(astError('x < 1 == 2')).toBe('unknown_identifier x');
    expect(astError('not x')).toBe('invalid_node Not');
  });

  test('call: the function first, then the arguments, then the keywords', () => {
    expect(astError('f(x)')).toBe('unknown_function');
    expect(astError('min(x, key=1)')).toBe('unknown_identifier x');
    expect(astError('min(1, key=1)')).toBe('kwargs_not_allowed');
    expect(astError('min(1, **product)')).toBe('kwargs_not_allowed');
    expect(astError('min(1, *product)')).toBe('invalid_node Starred');
    expect(astError('min(1, 2)')).toBe('ok');
    expect(astError('max()')).toBe('ok');
    expect(astError('min')).toBe('unknown_identifier min');
    expect(astError('(min)(1)')).toBe('ok');
  });

  test('subscript: only product or uom with a string key, the key is not visited', () => {
    expect(astError("product['x']")).toBe('ok');
    expect(astError("uom['x']")).toBe('ok');
    expect(astError("u'x' and product[u'x']")).toBe('constant_type');
    expect(astError('product[1]')).toBe('subscript_form');
    expect(astError('product[b"x"]')).toBe('subscript_form');
    expect(astError("product['a']['b']")).toBe('subscript_form');
    expect(astError("base['x']")).toBe('subscript_form');
    expect(astError('product[x]')).toBe('subscript_form');
  });
});

describe('constants', () => {
  test('int, float, None and bool are allowed', () => {
    for (const formula of ['1', '1.5', 'None', 'True', 'False', '1e999', '1_0'])
      expect(astError(formula)).toBe('ok');
  });

  test('str, bytes, complex and Ellipsis are constant_type outside a subscript', () => {
    for (const formula of ["'a'", 'b"a"', '1j', '1.5J', '1e3j', '...', "'a' 'b'", "u'a'"]) {
      expect(astError(formula)).toBe('constant_type');
    }
  });

  test('names', () => {
    for (const name of ['price_unit', 'quantity', 'base', 'product', 'uom'])
      expect(astError(name)).toBe('ok');
    for (const name of ['x', '__builtins__', 'True_', 'print', 'ｘ'])
      expect(astError(name)).toMatch(/^unknown_identifier/);
  });
});

describe('check pipeline', () => {
  test('the normalized text is validated, not the typed one', () => {
    expect(checkFormula('product.volume').ok).toBe(true);
    expect(checkFormula('product.volume.x').ok).toBe(false);
    expect(checkFormula('(product).volume + 1').ok).toBe(true);
    expect(checkFormula('ｐroduct . volume').ok).toBe(true);
  });

  test('syntax errors are invalid_formula', () => {
    for (const formula of [
      '1 +',
      '(',
      '1 2',
      'a b',
      '1__0',
      '0x',
      "'abc",
      '$',
      '1;2',
      '\x00',
      'x = 1',
    ]) {
      const result = checkFormula(formula);
      expect(result.ok ? 'ok' : result.error.code).toBe('invalid_formula');
    }
  });

  test('write_access cannot be reached from text', () => {
    for (const formula of ['x := 1', '(x := 1)', 'del x', 'for x in y: 1']) {
      const result = checkFormulaAst(formula);
      expect(result.ok ? 'ok' : result.error.code).not.toBe('write_access');
    }
  });
});
