// Seeded generator of the lexical corpus of the `formula-check` vectors. `scripts/capture-formula-check.py`
// holds the same pools, templates and generator (same linear congruential generator and seed); the
// vector test fails when the two produce different texts. Pools only use code points that Python 3.12
// (Unicode 15.0) and the JavaScript engine classify the same way.

const NUMBERS = [
  '1',
  '0',
  '10',
  '1_000',
  '1_0_0',
  '0x10',
  '0XfF',
  '0x_f',
  '0o7',
  '0b1',
  '0b_1',
  '00',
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
  '_1',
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
  '1e999',
  '9007199254740993',
  '123456789012345678901234567890',
  '0.1',
  '2.5',
  '100',
];
const OPERATORS = [
  '+',
  '-',
  '*',
  '/',
  '%',
  '//',
  '**',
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
];
const KEYS = [
  "'volume'",
  '"weight"',
  "r'x'",
  "u'y'",
  "'a' 'b'",
  "''",
  "'é'",
  "'\\x41'",
  "'\\u0041'",
  "'\\d'",
  "b'x'",
  "f'x'",
  "'''t'''",
  "'a\\\nb'",
  "'\\x4'",
  "'\\U00110000'",
  "'\\ud800'",
  "'abc",
  "'list_price'",
  "'factor'",
];
const ATTRIBUTES = [
  'product.volume',
  'product . weight',
  'uom.factor',
  'product.list_price',
  'product.__dunders__',
  'product._x',
  'uom.relative_factor',
  'product.volume.x',
  'ｐroduct.weight',
  'foo.bar',
  'product.sudo',
];
const TEMPLATES = [
  '{N} {O} {N}',
  '{A} {O} {N}',
  '{N} {O} {A}',
  'product[{K}]',
  'uom[{K}] {O} {N}',
  'min({N}, {N})',
  'max({A}, {N})',
  '-{N}',
  '+-+{N}',
  '- -{N}',
  '{N} {O} {N} {O} {N}',
  '({N} {O} {N}) {O} {N}',
  '{N} and {N} or {N}',
  '{N} < {N} < {N}',
  'not {N}',
  'min({N})',
  'min({N}, {N},)',
  'max({N}, key={N})',
  'product[{K}] {O} {N}',
  '{A} and {N} or {N}',
  '{N} if {A} else {N}',
  'price_unit {O} {N}',
  'quantity * {N} + base',
  '({A} or {N}) and {N} or {N}',
  'min(max(price_unit, {N}), base) * {N}',
  '{A}[{K}]',
];
const LAYOUTS = [
  '\x01',
  ' \x01',
  '\x01 ',
  '\n\x01',
  '\x01\n',
  '\x01  # c',
  '( \x01 )',
  '(\x01\n)',
  '(\n\x01\n)',
  '\x01\\\n',
  '\\\n\x01',
  '\t\x01',
  '\f\x01',
  '\x01\r\n',
  '\x01\r',
  '\x01\x00',
  '\ufeff\x01',
  '\xa0\x01',
  '\x01\n2',
  '\x01;',
  '\x01;1',
  '[\x01]',
  '(\x01,)',
  '\x01 \\ \n',
  '\x01 #\n',
];
const MUTATIONS = 4;

class Lcg {
  constructor(private state: number) {}
  next(n: number): number {
    this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0;
    return (this.state >>> 8) % n;
  }
}

function fill(template: string, rng: Lcg): string {
  return template.replace(/\{([NOKA])\}/g, (_, slot: string) => {
    const pool = { N: NUMBERS, O: OPERATORS, K: KEYS, A: ATTRIBUTES }[slot]!;
    return pool[rng.next(pool.length)]!;
  });
}

function mutate(text: string, rng: Lcg): string {
  const kind = rng.next(MUTATIONS);
  const at = rng.next(Math.max(text.length, 1));
  if (kind === 0) return text.slice(0, at) + text.slice(at + 1); // drop a character
  if (kind === 1) return text.includes('_') ? text.replace('_', '__') : text + '_'; // double an underscore
  if (kind === 2) return text.replace(/[([]/, (b) => (b === '(' ? '[' : '(')); // swap a bracket
  return text.slice(0, at) + ' ' + text.slice(at); // insert a space
}

/** `count` distinct formulas for `seed`. */
export function lexicalCorpus(seed: number, count: number): string[] {
  const rng = new Lcg(seed);
  const seen = new Set<string>();
  const out: string[] = [];
  while (out.length < count) {
    let text = fill(TEMPLATES[rng.next(TEMPLATES.length)]!, rng);
    if (rng.next(3) === 0) text = LAYOUTS[rng.next(LAYOUTS.length)]!.replace('\x01', () => text);
    if (rng.next(4) === 0) text = mutate(text, rng);
    if (seen.has(text)) continue;
    seen.add(text);
    out.push(text);
  }
  return out;
}
