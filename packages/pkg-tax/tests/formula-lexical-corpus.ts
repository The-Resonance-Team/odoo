// Seeded generator of lexical test formulas: number forms x operators x layouts x string keys, plus
// mutations (drop a character, double an underscore, swap a bracket). The `formula-check` capture
// script of the next slice runs the same algorithm in Python, so every step is plain integer
// arithmetic: xorshift32 and `% length` choices, in a fixed order. Change nothing here without
// changing that script.
export const LEXICAL_CORPUS_SEED = 20260182;

class Xorshift32 {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0 || 1;
  }

  next(): number {
    let x = this.state;
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    this.state = x >>> 0;
    return this.state;
  }

  below(bound: number): number {
    return this.next() % bound;
  }

  pick<T>(items: readonly T[]): T {
    return items[this.below(items.length)]!;
  }
}

const NUMBERS = [
  '1',
  '0',
  '00',
  '1_000',
  '1_0_0',
  '0x10',
  '0XfF',
  '0x_f',
  '0o7',
  '0b1',
  '0b_1',
  '0_0',
  '0e0',
  '0.0',
  '00.5',
  '1e3',
  '1E3',
  '1e+3',
  '1e-3',
  '1_0e1_0',
  '.5',
  '5.',
  '5.e3',
  '1.5_5',
  '1__0',
  '1_',
  '01',
  '0_1',
  '0x',
  '0xg',
  '0b2',
  '0o8',
  '1e',
  '1e+',
  '1.e',
  '1.0_',
  '1j',
  '1.5J',
  '0x1j',
  '1e3j',
  '1a',
  '-.01',
  '- -1',
  '+-+1',
  '9007199254740993',
  '1e999',
  '1e-999',
  '0.1',
  '123456789.123456789',
];

const OPERATORS = [
  '+',
  '-',
  '*',
  '/',
  '%',
  '**',
  '//',
  '@',
  '<<',
  '>>',
  '|',
  '&',
  '^',
  '<',
  '<=',
  '>',
  '>=',
  '==',
  '!=',
  '<>',
  'and',
  'or',
  'in',
  'not in',
  'is',
  'is not',
  'if 1 else',
  '->',
  ':=',
  '=',
];

const STRING_KEYS = [
  "'a'",
  '"a"',
  "u'a'",
  "U'a'",
  "r'a\\n'",
  "b'a'",
  "rb'a'",
  "f'a'",
  "fr'a{x}'",
  "'''a'''",
  '"""a"""',
  "'a' 'b'",
  "'a'\n'b'",
  "u'a' b'b'",
  "'\\n\\t\\\\'",
  "'\\x41'",
  "'\\x4'",
  "'\\u0041'",
  "'\\U0011FFFF'",
  "'\\101'",
  "'\\d'",
  "'\\ud83d'",
  "'😀'",
  "'é'",
  "''",
  "'a\nb'",
  "'a\\\nb'",
  "'a",
  "ur'a'",
  "'\\777'",
];

const NAMES = [
  'price_unit',
  'quantity',
  'base',
  'min',
  'max',
  'product',
  'uom',
  'ｐroduct',
  'é',
  '_1',
];

// Layouts of the core text: each wraps or decorates it, one per outcome the tokenizer distinguishes.
const LAYOUTS: readonly ((core: string) => string)[] = [
  (core) => core,
  (core) => ` ${core}`,
  (core) => `${core}\n`,
  (core) => `\n${core}`,
  (core) => `(${core}\n)`,
  (core) => `(\n${core})`,
  (core) => `${core} # comment`,
  (core) => `(${core} # comment\n)`,
  (core) => core.replace(' ', ' \\\n'),
  (core) => `${core}\r\n`,
  (core) => `\f${core}`,
  (core) => `${core}\n2`,
  (core) => `${core};`,
  (core) => `(${core}`,
];

function coreText(rng: Xorshift32): string {
  const left = rng.pick(NUMBERS);
  const operator = rng.pick(OPERATORS);
  switch (rng.below(4)) {
    case 0:
      return `${left} ${operator} ${rng.pick(NUMBERS)}`;
    case 1:
      return `product[${rng.pick(STRING_KEYS)}] ${operator} ${left}`;
    case 2:
      return `${rng.pick(NAMES)} ${operator} ${rng.pick(NAMES)}`;
    default:
      return `min(${left}, ${rng.pick(NAMES)}) ${operator} uom[${rng.pick(STRING_KEYS)}]`;
  }
}

function mutate(text: string, rng: Xorshift32): string {
  const at = rng.below(text.length);
  switch (rng.below(3)) {
    case 0:
      return text.slice(0, at) + text.slice(at + 1); // drop a character
    case 1: {
      const underscore = text.indexOf('_', at % 3);
      return underscore < 0 ? `${text}_` : `${text.slice(0, underscore)}_${text.slice(underscore)}`;
    }
    default: {
      const swapped: Record<string, string> = { '(': '[', ')': ']', '[': '(', ']': ')' };
      const bracket = [...text.slice(at)].findIndex((ch) => ch in swapped);
      if (bracket < 0) return `${text}]`;
      const index = at + bracket;
      return text.slice(0, index) + swapped[text[index]!] + text.slice(index + 1);
    }
  }
}

/** `count` distinct formulas, the same on every run and in the Python capture script. */
export function lexicalCorpus(count = 120): string[] {
  const rng = new Xorshift32(LEXICAL_CORPUS_SEED);
  const seen = new Set<string>();
  const cases: string[] = [];
  while (cases.length < count) {
    const text = rng.pick(LAYOUTS)(coreText(rng));
    // Every third case mutates the previous one: dropped character, doubled underscore, swapped bracket.
    const candidate = cases.length % 3 === 2 ? mutate(cases.at(-1)!, rng) : text;
    if (seen.has(candidate)) continue;
    seen.add(candidate);
    cases.push(candidate);
  }
  return cases;
}
