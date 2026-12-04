// String literals: prefixes, quotes, escapes, concatenation and f-strings, as CPython 3.12 parses them.
// Expected values are Python's own `ast.parse` results (checked against 3.12 when written). The
// exception is `\N{NAME}`, which pkg-tax rejects with `unsupported_escape` (docs/DIFF.md).
import { describe, expect, test } from 'bun:test';

import { parseFormula } from '../formula';
import { accepts, dump, rejection } from './formula-helpers';

const raw = String.raw;

// [source, expected dump]: Python 3.12 `repr` of the constants, `u` marks `Constant.kind == 'u'`.
const STRINGS: [string, string][] = [
  [raw`product['a']`, raw`Subscript(product, 'a')`],
  [raw`product["a"]`, raw`Subscript(product, 'a')`],
  [raw`product[u'a']`, raw`Subscript(product, u'a')`],
  [raw`product[U'a']`, raw`Subscript(product, 'a')`],
  [raw`product[r'a\n']`, raw`Subscript(product, 'a\\n')`],
  [raw`product[R'a']`, raw`Subscript(product, 'a')`],
  [raw`product[b'a']`, raw`Subscript(product, b'a')`],
  [raw`product[rb'a']`, raw`Subscript(product, b'a')`],
  [raw`product[Rb'a']`, raw`Subscript(product, b'a')`],
  [raw`product[bR'a']`, raw`Subscript(product, b'a')`],
  [raw`product['''a''']`, raw`Subscript(product, 'a')`],
  [raw`product["""a"""]`, raw`Subscript(product, 'a')`],
  [raw`product['a' 'b']`, raw`Subscript(product, 'ab')`],
  ["product['a'\n'b']", raw`Subscript(product, 'ab')`],
  [raw`product[u'a' 'b']`, raw`Subscript(product, u'ab')`],
  [raw`product['a' u'b']`, raw`Subscript(product, 'ab')`],
  [raw`product[b'a' b'b']`, raw`Subscript(product, b'ab')`],
  [raw`product['\n\t\\']`, raw`Subscript(product, '\n\t\\')`],
  [raw`product['\x41']`, raw`Subscript(product, 'A')`],
  [raw`product['\u0041']`, raw`Subscript(product, 'A')`],
  [raw`product['\U00000041']`, raw`Subscript(product, 'A')`],
  [raw`product['\101']`, raw`Subscript(product, 'A')`],
  [raw`product['\777']`, "Subscript(product, 'ǿ')"], // raw`` would turn non-ASCII into \u escapes under Bun
  [raw`product['\0']`, raw`Subscript(product, '\x00')`],
  [raw`product['\08']`, raw`Subscript(product, '\x008')`],
  [raw`product['\d']`, raw`Subscript(product, '\\d')`],
  [raw`product['\'']`, raw`Subscript(product, "'")`],
  [raw`product['\"']`, raw`Subscript(product, '"')`],
  [raw`product['\a\b\f\r\v']`, raw`Subscript(product, '\x07\x08\x0c\r\x0b')`],
  ["product['\\\nb']", raw`Subscript(product, 'b')`],
  ["product['''a\nb''']", raw`Subscript(product, 'a\nb')`],
  [raw`product['\ud83d\ude00']`, raw`Subscript(product, '\ud83d\ude00')`],
  ["product['😀']", "Subscript(product, '😀')"],
  ["product['é']", "Subscript(product, 'é')"],
  [raw`product['']`, raw`Subscript(product, '')`],
  [raw`product[b'\x41\101\n']`, raw`Subscript(product, b'AA\n')`],
  [raw`product[b'\u0041\N']`, raw`Subscript(product, b'\\u0041\\N')`],
  [raw`product[rb'\x41']`, raw`Subscript(product, b'\\x41')`],
  [raw`product[r'\'']`, raw`Subscript(product, "\\'")`],
  [raw`product[r'\\']`, raw`Subscript(product, '\\\\')`],
];

const FSTRINGS: [string, string | null][] = [
  [raw`f'{x}'`, 'JoinedStr([FormattedValue(x, -1, _)])'],
  [raw`f'{x!r}'`, 'JoinedStr([FormattedValue(x, 114, _)])'],
  [raw`f'{x!s:>10}'`, raw`JoinedStr([FormattedValue(x, 115, JoinedStr(['>10']))])`],
  [raw`f'{x=}'`, raw`JoinedStr(['x=', FormattedValue(x, 114, _)])`],
  [raw`f'{ x = }'`, raw`JoinedStr([' x = ', FormattedValue(x, 114, _)])`],
  [raw`f'{x=!s}'`, raw`JoinedStr(['x=', FormattedValue(x, 115, _)])`],
  [raw`f'{"\n"=}'`, raw`JoinedStr(['"\n"=', FormattedValue('\n', 114, _)])`], // 3.12 decodes the text
  [raw`fr'{"\n"=}'`, raw`JoinedStr(['"\\n"=', FormattedValue('\n', 114, _)])`],
  [raw`f'{x=:>5}'`, raw`JoinedStr(['x=', FormattedValue(x, -1, JoinedStr(['>5']))])`],
  [raw`f'{x!r }'`, 'JoinedStr([FormattedValue(x, 114, _)])'],
  [raw`f'{x:{y}}'`, 'JoinedStr([FormattedValue(x, -1, JoinedStr([FormattedValue(y, -1, _)]))])'],
  [
    raw`f'{x:{{}}}'`,
    'JoinedStr([FormattedValue(x, -1, JoinedStr([FormattedValue(Dict([], []), -1, _)]))])',
  ],
  [raw`f'{{}}'`, raw`JoinedStr(['{}'])`],
  [
    raw`f'{x!r:^{w}}'`,
    raw`JoinedStr([FormattedValue(x, 114, JoinedStr(['^', FormattedValue(w, -1, _)]))])`,
  ],
  [
    raw`f'a{x}b{y}c'`,
    raw`JoinedStr(['a', FormattedValue(x, -1, _), 'b', FormattedValue(y, -1, _), 'c'])`,
  ],
  [raw`f'{"a"}'`, raw`JoinedStr([FormattedValue('a', -1, _)])`],
  [raw`f'{'a'}'`, raw`JoinedStr([FormattedValue('a', -1, _)])`],
  [raw`f'{f'{y}'}'`, 'JoinedStr([FormattedValue(JoinedStr([FormattedValue(y, -1, _)]), -1, _)])'],
  [raw`f'{x}' 'y'`, raw`JoinedStr([FormattedValue(x, -1, _), 'y'])`],
  [raw`'y' f'{x}'`, raw`JoinedStr(['y', FormattedValue(x, -1, _)])`],
  [raw`u'a' f'{x}'`, raw`JoinedStr([u'a', FormattedValue(x, -1, _)])`],
  [raw`f'{x}' u'a' 'b'`, raw`JoinedStr([FormattedValue(x, -1, _), u'ab'])`],
  [raw`f'{x}' f'{y}'`, 'JoinedStr([FormattedValue(x, -1, _), FormattedValue(y, -1, _)])'],
  [raw`f''`, 'JoinedStr([])'],
  [raw`f'{(x:=5)}'`, 'JoinedStr([FormattedValue(NamedExpr(x:Store, 5), -1, _)])'],
  [raw`f'{x==y}'`, 'JoinedStr([FormattedValue(Compare(x, [Eq], [y]), -1, _)])'],
  [raw`f'{1,2}'`, 'JoinedStr([FormattedValue(Tuple([1, 2]), -1, _)])'],
  [raw`f'{*a,}'`, 'JoinedStr([FormattedValue(Tuple([Starred(a)]), -1, _)])'],
  [raw`f'{yield x}'`, 'JoinedStr([FormattedValue(Yield(x), -1, _)])'],
  [raw`f'{x:%Y-%m-%d}'`, raw`JoinedStr([FormattedValue(x, -1, JoinedStr(['%Y-%m-%d']))])`],
  [raw`fr'\n{x}'`, raw`JoinedStr(['\\n', FormattedValue(x, -1, _)])`],
  [raw`f'\n{x}'`, raw`JoinedStr(['\n', FormattedValue(x, -1, _)])`],
  [raw`f'\{x}'`, raw`JoinedStr(['\\', FormattedValue(x, -1, _)])`],
  ["f'{x # c\n}'", 'JoinedStr([FormattedValue(x, -1, _)])'],
  ["f'''{\nx\n}'''", 'JoinedStr([FormattedValue(x, -1, _)])'],
  ["f'{x:\n}'", 'JoinedStr([FormattedValue(x, -1, JoinedStr([]))])'], // a newline ends the spec
  // CPython 3.12 decodes the escapes of a format spec even in a raw f-string.
  [raw`fr'{x:\n}'`, raw`JoinedStr([FormattedValue(x, -1, JoinedStr(['\n']))])`],
  [raw`f'{lambda: 1}'`, null], // the colon starts the format spec
  [raw`f'{x:{y=}}'`, null], // CPython 3.12 raises ValueError
  [raw`f'{x:{y:{z:{w}}}}'`, null], // expressions nested too deeply
  [raw`f'{}'`, null],
  [raw`f'{x!}'`, null],
  [raw`f'{x!x}'`, null],
  [raw`f'{x'`, null],
  [raw`f'x}'`, null],
  [raw`b'a' f'b'`, null],
  [raw`'a' b'b'`, null],
  ["f'{x:a\nb}'", null],
];

describe('string literals', () => {
  for (const [source, expected] of STRINGS) {
    test(`${JSON.stringify(source)} parses as ${expected}`, () => {
      expect(dump(source)).toBe(expected);
    });
  }

  test('a str keeps lone surrogates as separate code points', () => {
    const parsed = parseFormula(raw`'\ud83d\ude00'`);
    if (!parsed.ok || parsed.ast.body.type !== 'Constant') throw new Error('not a constant');
    expect(parsed.ast.body.value).toMatchObject({ type: 'str', codePoints: [0xd83d, 0xde00] });
  });

  const REJECTED = [
    "'a",
    `'a\nb'`,
    raw`'\x4'`,
    raw`'\x'`,
    raw`'\u004'`,
    raw`'\U00110000'`,
    raw`b'\x4'`,
    "b'é'",
    "b'a' 'b'",
    "'a' b'b'",
    "u'a' b'b'",
    raw`ur'a'`,
    raw`ru'a'`,
    raw`bu'a'`,
    raw`uf'a'`,
    raw`bf'a'`,
    "'''a'",
    "'a'''x",
    "'\\",
  ];
  for (const source of REJECTED) {
    test(`${JSON.stringify(source)} is rejected`, () => {
      expect(rejection(source)).toBe('invalid_formula');
    });
  }

  test('a trailing backslash escape of a raw string still hides the quote', () => {
    expect(accepts(raw`r'\''`)).toBe(true);
    expect(rejection("r'\\'")).toBe('invalid_formula');
  });
});

describe('f-strings', () => {
  for (const [source, expected] of FSTRINGS) {
    test(`${JSON.stringify(source)} ${expected === null ? 'is rejected' : `parses as ${expected}`}`, () => {
      if (expected === null) expect(rejection(source)).toBe('invalid_formula');
      else expect(dump(source)).toBe(expected);
    });
  }
});

describe('\\N{NAME} escapes (no Unicode name table: docs/DIFF.md)', () => {
  const unsupported = (text: string) => {
    const result = parseFormula(text);
    return result.ok ? null : result.error;
  };

  test('a named escape in a str or f-string literal is rejected with the escape text', () => {
    for (const source of [
      raw`product['\N{DIGIT ONE}']`,
      raw`'\N{DIGIT ONE}'`,
      raw`'''x\N{DIGIT ONE}'''`,
      raw`f'\N{DIGIT ONE}'`,
      raw`f'{x}\N{DIGIT ONE}'`,
      raw`'a' '\N{DIGIT ONE}'`,
    ]) {
      expect(unsupported(source)).toEqual({
        code: 'unsupported_escape',
        params: { escape: raw`\N{DIGIT ONE}` },
      });
    }
  });

  test('a malformed or unknown \\N is reported with the two characters', () => {
    expect(unsupported(raw`'\N'`)?.params).toEqual({ escape: raw`\N` });
    expect(unsupported(raw`'\Nx'`)?.params).toEqual({ escape: raw`\N` });
    expect(unsupported(raw`'\N{unterminated'`)?.code).toBe('unsupported_escape');
  });

  test('raw and bytes literals have no \\N escape and an escaped backslash is no escape', () => {
    expect(dump(raw`r'\N{DIGIT ONE}'`)).toBe(raw`'\\N{DIGIT ONE}'`);
    expect(dump(raw`b'\N{DIGIT ONE}'`)).toBe(raw`b'\\N{DIGIT ONE}'`);
    expect(dump(raw`fr'\N{x}'`)).toBe(raw`JoinedStr(['\\N', FormattedValue(x, -1, _)])`);
    expect(dump(raw`'\\N{x}'`)).toBe(raw`'\\N{x}'`);
  });
});
