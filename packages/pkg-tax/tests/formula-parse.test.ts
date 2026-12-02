// The expression grammar of `ast.parse(text, mode="eval")` (Python 3.12): structure of the AST, what is
// accepted and what is rejected. Expected dumps are Python's own ASTs in the helper's compact form.
import { describe, expect, test } from 'bun:test';

import { NODE_FIELDS, parseFormula, type AstNode } from '../formula';
import { dump } from './formula-helpers';

const STRUCTURE: [source: string, expected: string][] = [
  ['x if y else z', 'IfExp(y, x, z)'],
  ['x if y else z if w else v', 'IfExp(y, x, IfExp(w, z, v))'],
  ['lambda: 1', 'Lambda(arguments([], [], _, [], [], _, []), 1)'],
  [
    'lambda x, y=1, *a, z, w=2, **k: x',
    'Lambda(arguments([], [arg(x), arg(y)], arg(a), [arg(z), arg(w)], [_, 2], arg(k), [1]), x)',
  ],
  ['lambda x, /, y: 0', 'Lambda(arguments([arg(x)], [arg(y)], _, [], [], _, []), 0)'],
  ['lambda x=1, /, y=2: 0', 'Lambda(arguments([arg(x)], [arg(y)], _, [], [], _, [1, 2]), 0)'],
  ['a < b < c', 'Compare(a, [Lt, Lt], [b, c])'],
  ['a is not b', 'Compare(a, [IsNot], [b])'],
  ['a not in b', 'Compare(a, [NotIn], [b])'],
  ['a == b != c', 'Compare(a, [Eq, NotEq], [b, c])'],
  ['x or y and z', 'BoolOp(Or, [x, BoolOp(And, [y, z])])'],
  ['x and not y or z', 'BoolOp(Or, [BoolOp(And, [x, UnaryOp(Not, y)]), z])'],
  ['not not x', 'UnaryOp(Not, UnaryOp(Not, x))'],
  ['not x == y', 'UnaryOp(Not, Compare(x, [Eq], [y]))'],
  ['-x ** 2', 'UnaryOp(USub, BinOp(x, Pow, 2))'],
  ['x ** -y', 'BinOp(x, Pow, UnaryOp(USub, y))'],
  ['x ** y ** z', 'BinOp(x, Pow, BinOp(y, Pow, z))'],
  ['await x ** 2', 'BinOp(Await(x), Pow, 2)'],
  ['- - x', 'UnaryOp(USub, UnaryOp(USub, x))'],
  ['~x', 'UnaryOp(Invert, x)'],
  ['x @ y', 'BinOp(x, MatMult, y)'],
  ['x // y % z', 'BinOp(BinOp(x, FloorDiv, y), Mod, z)'],
  ['x << y >> z', 'BinOp(BinOp(x, LShift, y), RShift, z)'],
  ['x | y ^ z & w', 'BinOp(x, BitOr, BinOp(y, BitXor, BinOp(z, BitAnd, w)))'],
  ['1 + 2 * 3 - 4 / 5', 'BinOp(BinOp(1, Add, BinOp(2, Mult, 3)), Sub, BinOp(4, Div, 5))'],
  ['a.b.c', 'Attribute(Attribute(a, b), c)'],
  ['a . b', 'Attribute(a, b)'],
  ['f()', 'Call(f, [], [])'],
  ['f(a, b=1, *c, **d)', 'Call(f, [a, Starred(c)], [keyword(b, 1), keyword(_, d)])'],
  ['f(x for x in y)', 'Call(f, [GeneratorExp(x, [comprehension(x:Store, y, [], 0)])], [])'],
  ['f(a=1, *b)', 'Call(f, [Starred(b)], [keyword(a, 1)])'],
  ['f(**k, a=1)', 'Call(f, [], [keyword(_, k), keyword(a, 1)])'],
  ['a[1]', 'Subscript(a, 1)'],
  ['a[1:2]', 'Subscript(a, Slice(1, 2, _))'],
  ['a[1:2:3]', 'Subscript(a, Slice(1, 2, 3))'],
  ['a[::]', 'Subscript(a, Slice(_, _, _))'],
  ['a[:, 1]', 'Subscript(a, Tuple([Slice(_, _, _), 1]))'],
  ['a[1,]', 'Subscript(a, Tuple([1]))'],
  ['a[1, 2]', 'Subscript(a, Tuple([1, 2]))'],
  ['a[*b]', 'Subscript(a, Tuple([Starred(b)]))'],
  ['a[*b, c]', 'Subscript(a, Tuple([Starred(b), c]))'],
  ['a[x:=1]', 'Subscript(a, NamedExpr(x:Store, 1))'],
  ['a[1:2, ::3]', 'Subscript(a, Tuple([Slice(1, 2, _), Slice(_, _, 3)]))'],
  ['()', 'Tuple([])'],
  ['(1,)', 'Tuple([1])'],
  ['(1, 2)', 'Tuple([1, 2])'],
  ['1,', 'Tuple([1])'],
  ['1, 2,', 'Tuple([1, 2])'],
  ['(1)', '1'],
  ['((1))', '1'],
  ['[]', 'List([])'],
  ['[1, 2,]', 'List([1, 2])'],
  ['[*a, b]', 'List([Starred(a), b])'],
  ['{}', 'Dict([], [])'],
  ['{1: 2, **a}', 'Dict([1, _], [2, a])'],
  ['{1, 2}', 'Set([1, 2])'],
  ['{*a}', 'Set([Starred(a)])'],
  ["{**a, 'b': 1}", "Dict([_, 'b'], [a, 1])"],
  ['[x for x in y if z]', 'ListComp(x, [comprehension(x:Store, y, [z], 0)])'],
  ['[x for x, in y]', 'ListComp(x, [comprehension(Tuple([x:Store]), y, [], 0)])'],
  ['[x for (a, b) in y]', 'ListComp(x, [comprehension(Tuple([a:Store, b:Store]), y, [], 0)])'],
  ['[x for [a, b] in y]', 'ListComp(x, [comprehension(List([a:Store, b:Store]), y, [], 0)])'],
  ['[x for x.y in z]', 'ListComp(x, [comprehension(Attribute(x, y), z, [], 0)])'],
  ['[x for x[0] in z]', 'ListComp(x, [comprehension(Subscript(x, 0), z, [], 0)])'],
  [
    '[x for *x, y in z]',
    'ListComp(x, [comprehension(Tuple([Starred(x:Store), y:Store]), z, [], 0)])',
  ],
  [
    '[x for x in y for z in w]',
    'ListComp(x, [comprehension(x:Store, y, [], 0), comprehension(z:Store, w, [], 0)])',
  ],
  ['[x async for x in y]', 'ListComp(x, [comprehension(x:Store, y, [], 1)])'],
  ['{k: v for k, v in x}', 'DictComp(k, v, [comprehension(Tuple([k:Store, v:Store]), x, [], 0)])'],
  ['{x for x in y}', 'SetComp(x, [comprehension(x:Store, y, [], 0)])'],
  ['(x for x in y)', 'GeneratorExp(x, [comprehension(x:Store, y, [], 0)])'],
  ['(x := 1)', 'NamedExpr(x:Store, 1)'],
  ['(yield)', 'Yield(_)'],
  ['(yield x)', 'Yield(x)'],
  ['(yield from x)', 'YieldFrom(x)'],
  ['(yield 1, 2)', 'Yield(Tuple([1, 2]))'],
  ['...', '...'],
  ['None', 'None'],
  ['True + 1', 'BinOp(True, Add, 1)'],
  ["f'{x}'", 'JoinedStr([FormattedValue(x, -1, _)])'],
  ['print', 'print'],
  ['exec', 'exec'],
  ['match', 'match'],
  ['case', 'case'],
  ['_', '_'],
  ['type', 'type'],
  ['__builtins__', '__builtins__'],
  ['ｐroduct', 'product'],
  ['ｉf', 'if'],
  ['ℌ', 'H'],
  ['𝐚', 'a'],
  ['x\\\n+ 1', 'BinOp(x, Add, 1)'],
  ['(1 +\n 2)', 'BinOp(1, Add, 2)'],
  ['(1 +  # c\n 2)', 'BinOp(1, Add, 2)'],
  ['1 # c', '1'],
  ['# c\n1', '1'],
  ['\n\n1\n', '1'],
  ['\f1', '1'],
  ['1\r\n', '1'],
  ['(\n1\n)', '1'],
  ['x if (y) else (z)', 'IfExp(y, x, z)'],
  ['1 if 2 else 3 if 4 else 5', 'IfExp(2, 1, IfExp(4, 3, 5))'],
  ['lambda: (yield)', 'Lambda(arguments([], [], _, [], [], _, []), Yield(_))'],
  ['lambda *, a: 0', 'Lambda(arguments([], [], _, [arg(a)], [_], _, []), 0)'],
  ['lambda **k,: 0', 'Lambda(arguments([], [], _, [], [], arg(k), []), 0)'],
  ['lambda x,: 0', 'Lambda(arguments([], [arg(x)], _, [], [], _, []), 0)'],
  ['[lambda: 1]', 'List([Lambda(arguments([], [], _, [], [], _, []), 1)])'],
  ['a if b else lambda: c', 'IfExp(b, a, Lambda(arguments([], [], _, [], [], _, []), c))'],
  ['x[lambda: 1]', 'Subscript(x, Lambda(arguments([], [], _, [], [], _, []), 1))'],
];

describe('grammar', () => {
  for (const [source, expected] of STRUCTURE) {
    test(`${JSON.stringify(source)}`, () => expect(dump(source)).toBe(expected));
  }
});

describe('result', () => {
  test('every node has the type and the fields of Python, in order', () => {
    const source =
      "lambda x, /, y=1, *a, z, **k: [x for x, in y if z] + f(a, b=1, *c, **d)[1:2, *e] if {1: 2, **g} else {h async for h in i} or (yield from j) or f'{k!r:>{l}}' or (m := -n ** 2)";
    const parsed = parseFormula(source);
    if (!parsed.ok) throw new Error(JSON.stringify(parsed.error));
    const seen = new Set<string>();
    const visit = (value: unknown): void => {
      if (Array.isArray(value)) return value.forEach(visit);
      if (value === null || typeof value !== 'object') return;
      const node = value as AstNode;
      if (!(node.type in NODE_FIELDS)) return; // a Constant value
      seen.add(node.type);
      expect(Object.keys(node)).toEqual(['type', ...NODE_FIELDS[node.type]]);
      for (const field of NODE_FIELDS[node.type])
        visit((node as unknown as Record<string, unknown>)[field]);
    };
    visit(parsed.ast);
    expect([...seen].sort()).toEqual(
      [
        'BinOp',
        'BoolOp',
        'Call',
        'Constant',
        'Dict',
        'Expression',
        'FormattedValue',
        'IfExp',
        'JoinedStr',
        'Lambda',
        'ListComp',
        'NamedExpr',
        'Name',
        'SetComp',
        'Slice',
        'Starred',
        'Subscript',
        'Tuple',
        'UnaryOp',
        'YieldFrom',
        'arguments',
        'arg',
        'comprehension',
        'keyword',
      ].sort(),
    );
  });

  test('a rejected text returns the error and never throws', () => {
    expect(parseFormula('1 +')).toMatchObject({ ok: false, error: { code: 'invalid_formula' } });
    expect(parseFormula('')).toMatchObject({ ok: false });
  });
});
