// Syntax that CPython 3.12 rejects, and the lexical layer around expressions: layout, identifiers and
// operator tokens.
import { describe, expect, test } from 'bun:test';

import { accepts, dump, rejection } from './formula-helpers';

const REJECTED = [
  '*a',
  '*a, b',
  '(*a)',
  'a <> b',
  'a ! b',
  'a -> b',
  'a := 1',
  '(a.b := 1)',
  '(a[0] := 1)',
  'f(a=b:=1)',
  'a[b:=1:2]',
  'a[]',
  'a[,]',
  'lambda x=1, y: 0',
  'lambda /: 0',
  'lambda *: 0',
  'lambda *a, *b: 0',
  'lambda **k, a: 0',
  'lambda *a, /, b: 0',
  '{**a for x in y}',
  '{1: 2, 3}',
  '{x := 1: 2}',
  '{,}',
  '(,)',
  '(1,,2)',
  '1,,2',
  ',',
  '[1 for 1 in z]',
  '[1 for x + y in z]',
  '[1 for f() in z]',
  '[1 for x in y if z else w]',
  '[async for x in y]',
  '[1 for x in a, b]',
  '(x for x in y,)',
  'f(x for x in y,)',
  'f(a, x for x in y)',
  'f(x for x in y, a)',
  'f(*a for a in b)',
  'f(a=1, b)',
  'f(**k, a)',
  'f(**k, *a)',
  'f(a.b=1)',
  'f(None=1)',
  'f(,)',
  'f(a b)',
  'f(**)',
  'f(*)',
  'f(a=)',
  'f(=1)',
  'a.1',
  'a.if',
  'a.None',
  'x = 1',
  'x += 1',
  'x; y',
  '1;',
  '1\n2',
  '(1\n2)',
  '(1 2)',
  'yield',
  'yield x',
  '(yield x for x in y)',
  'not',
  'x if y',
  'x if y else',
  '',
  ' ',
  '\n',
  '$',
  '?',
  '`x`',
  'x!',
  '1 +',
  '(1',
  '1)',
  '(1]',
  '{1)',
  'x[1',
  'f(',
  '\\',
  'x\\ \n+ 1',
  '1\\',
  '\0',
  '1\0',
  '\ufeff1',
  '1\u00a0',
  '\u00a01',
  '1\u2003+1',
  '1 +\u3000 1',
  '1 +\u2028 1',
  '€',
  'x€',
  '1 and',
  'a not b',
  'a b',
  'lambda: ',
  'lambda x',
  'await',
  '...x',
  '. .',
  '..',
  'x..y',
  // lone surrogates in the source are not valid UTF-8, so `ast.parse` raises ValueError
  '\ud800',
  '1 + \ud800',
  'x\udfff',
];

describe('rejected syntax', () => {
  for (const source of REJECTED) {
    test(`${JSON.stringify(source)} is rejected`, () => {
      expect(rejection(source)).toBe('invalid_formula');
    });
  }
});

describe('layout', () => {
  test('comments, form feed, blank lines, continuation and CRLF are accepted', () => {
    for (const source of [
      '1 # c',
      '# c\n1',
      '1\n# c\n',
      '1\n  # c\n',
      '\n\n1\n\n',
      '\f1',
      '1\n\f',
      '1\n \f',
      '1\r\n',
      '1\r',
      '1 +\\\n2',
      '(1 +\r\n2)',
      '(1 +\r2)',
      '1\n\\\n\n',
      '\\\n1',
      '(\n1\n)',
      'x\n \n\t\n',
    ]) {
      expect(accepts(source)).toBe(true);
    }
  });

  test('leading indentation and further statements are rejected', () => {
    for (const source of [
      ' 1',
      '\t1',
      '\n 1',
      ' \t1',
      '\f 1',
      '1\n 2',
      '1\n2',
      '1\n  ',
      '1\n\t',
      '1\n\n  ',
      ' ',
      '1\\\n',
      '1 \\',
      '1\n\\',
    ]) {
      expect(rejection(source)).toBe('invalid_formula');
    }
  });

  test('line endings are translated, also inside strings', () => {
    expect(dump("'''a\r\nb\rc'''")).toBe("'a\\nb\\nc'");
  });

  test('brackets nest to 200 levels, as the CPython tokenizer allows', () => {
    expect(accepts(`${'('.repeat(200)}1${')'.repeat(200)}`)).toBe(true);
    expect(rejection(`${'('.repeat(201)}1${')'.repeat(201)}`)).toBe('invalid_formula');
  });
});

describe('identifiers', () => {
  test('keywords are recognised before NFKC, so a fullwidth keyword is a name', () => {
    expect(dump('ｉf')).toBe('if');
    expect(dump("ｐroduct['a']")).toBe("Subscript(product, 'a')");
    expect(dump('ｉf if ｉf else ｉf')).toBe('IfExp(if, if, if)');
    expect(accepts('if')).toBe(false);
    expect(accepts('not')).toBe(false);
  });

  test('soft keywords and builtins are plain names', () => {
    for (const name of [
      'match',
      'case',
      '_',
      'type',
      'print',
      'exec',
      '__builtins__',
      'isinstance',
    ]) {
      expect(dump(name)).toBe(name);
    }
  });

  test('non-ASCII identifiers follow XID_Start and XID_Continue', () => {
    expect(dump('é')).toBe('é');
    expect(dump('x\u0301')).toBe('x\u0301'); // combining mark: XID_Continue, no NFKC change
    expect(dump('ℌ')).toBe('H');
    expect(dump('𝐚 + 1')).toBe('BinOp(a, Add, 1)');
    for (const source of ['€', 'x€', '\u0301x', '·', '\u00a0', 'x\u2028y']) {
      expect(rejection(source)).toBe('invalid_formula');
    }
  });
});

describe('operators', () => {
  test.each([
    ['**', 'Pow'],
    ['//', 'FloorDiv'],
    ['%', 'Mod'],
    ['@', 'MatMult'],
    ['<<', 'LShift'],
    ['>>', 'RShift'],
    ['|', 'BitOr'],
    ['^', 'BitXor'],
    ['&', 'BitAnd'],
  ])('%s tokenizes and parses as %s', (operator, name) => {
    expect(dump(`a ${operator} b`)).toBe(`BinOp(a, ${name}, b)`);
  });

  test.each([
    ['==', 'Eq'],
    ['!=', 'NotEq'],
    ['<', 'Lt'],
    ['<=', 'LtE'],
    ['>', 'Gt'],
    ['>=', 'GtE'],
    ['in', 'In'],
    ['not in', 'NotIn'],
    ['is', 'Is'],
    ['is not', 'IsNot'],
  ])('%s parses as %s', (operator, name) => {
    expect(dump(`a ${operator} b`)).toBe(`Compare(a, [${name}], [b])`);
  });

  test('augmented assignment, walrus outside parentheses and arrows are not expressions', () => {
    for (const operator of [
      '+=',
      '-=',
      '*=',
      '/=',
      '//=',
      '%=',
      '@=',
      '&=',
      '|=',
      '^=',
      '>>=',
      '<<=',
      '**=',
      '->',
      ':=',
      '=',
    ]) {
      expect(rejection(`a ${operator} b`)).toBe('invalid_formula');
    }
  });
});
