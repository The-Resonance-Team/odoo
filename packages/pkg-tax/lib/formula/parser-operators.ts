// Operator precedence levels of the expression grammar, from `disjunction` down to `primary`.
import type { BinOperator, BoolOp, CompareOperator, Expr, Keyword } from './ast';
import { ParserBase } from './parser-base';

const BIN_LEVELS: readonly (readonly [string, BinOperator][])[] = [
  [['|', 'BitOr']],
  [['^', 'BitXor']],
  [['&', 'BitAnd']],
  [
    ['<<', 'LShift'],
    ['>>', 'RShift'],
  ],
  [
    ['+', 'Add'],
    ['-', 'Sub'],
  ],
  [
    ['*', 'Mult'],
    ['/', 'Div'],
    ['//', 'FloorDiv'],
    ['%', 'Mod'],
    ['@', 'MatMult'],
  ],
];

const COMPARE_OPS: Record<string, CompareOperator> = {
  '==': 'Eq',
  '!=': 'NotEq',
  '<': 'Lt',
  '<=': 'LtE',
  '>': 'Gt',
  '>=': 'GtE',
};

export abstract class OperatorParser extends ParserBase {
  /** `atom` rule. */
  protected abstract atom(): Expr;
  /** The arguments of a call after its `(`, up to and including the `)`. */
  protected abstract callArguments(): { args: Expr[]; keywords: Keyword[] };
  /** The slices of a subscript after its `[`, up to and including the `]`. */
  protected abstract slices(): Expr;

  protected disjunction(): Expr {
    return this.boolOp('or', 'Or', () => this.conjunction());
  }

  private conjunction(): Expr {
    return this.boolOp('and', 'And', () => this.inversion());
  }

  private boolOp(keyword: string, op: BoolOp['op'], operand: () => Expr): Expr {
    const first = operand();
    if (!this.isKeyword(keyword)) return first;
    const values = [first];
    while (this.acceptKeyword(keyword)) values.push(operand());
    return { type: 'BoolOp', op, values };
  }

  private inversion(): Expr {
    if (this.acceptKeyword('not')) {
      return this.nested(() => ({ type: 'UnaryOp', op: 'Not', operand: this.inversion() }));
    }
    return this.comparison();
  }

  private comparison(): Expr {
    const left = this.bitwiseOr();
    const ops: CompareOperator[] = [];
    const comparators: Expr[] = [];
    for (;;) {
      const op = this.compareOperator();
      if (op === null) break;
      ops.push(op);
      comparators.push(this.bitwiseOr());
    }
    return ops.length === 0 ? left : { type: 'Compare', left, ops, comparators };
  }

  private compareOperator(): CompareOperator | null {
    const token = this.peek();
    if (token.type === 'OP' && token.value in COMPARE_OPS) {
      this.next();
      return COMPARE_OPS[token.value]!;
    }
    if (this.acceptKeyword('in')) return 'In';
    if (this.isKeyword('not') && this.isKeyword('in', 1)) {
      this.next();
      this.next();
      return 'NotIn';
    }
    if (this.acceptKeyword('is')) return this.acceptKeyword('not') ? 'IsNot' : 'Is';
    return null;
  }

  /** `bitwise_or` rule: the level used for targets, `**` operands of dicts and starred items. */
  protected bitwiseOr(): Expr {
    return this.binaryLevel(0);
  }

  private binaryLevel(level: number): Expr {
    if (level === BIN_LEVELS.length) return this.factor();
    const operators = BIN_LEVELS[level]!;
    let left = this.binaryLevel(level + 1);
    for (;;) {
      const token = this.peek();
      const found =
        token.type === 'OP' ? operators.find(([text]) => text === token.value) : undefined;
      if (found === undefined) return left;
      this.next();
      left = { type: 'BinOp', left, op: found[1], right: this.binaryLevel(level + 1) };
    }
  }

  private factor(): Expr {
    const token = this.peek();
    if (
      token.type === 'OP' &&
      (token.value === '+' || token.value === '-' || token.value === '~')
    ) {
      this.next();
      const op = token.value === '+' ? 'UAdd' : token.value === '-' ? 'USub' : 'Invert';
      return this.nested(() => ({ type: 'UnaryOp', op, operand: this.factor() }));
    }
    return this.power();
  }

  private power(): Expr {
    const left = this.awaitPrimary();
    if (!this.acceptOp('**')) return left;
    return this.nested(() => ({ type: 'BinOp', left, op: 'Pow', right: this.factor() }));
  }

  private awaitPrimary(): Expr {
    if (this.acceptKeyword('await')) return { type: 'Await', value: this.primary() };
    return this.primary();
  }

  private primary(): Expr {
    let value = this.atom();
    for (;;) {
      if (this.acceptOp('.')) {
        value = { type: 'Attribute', value, attr: this.expectName(), ctx: 'Load' };
      } else if (this.acceptOp('(')) {
        value = { type: 'Call', func: value, ...this.callArguments() };
      } else if (this.acceptOp('[')) {
        value = { type: 'Subscript', value, slice: this.slices(), ctx: 'Load' };
      } else {
        return value;
      }
    }
  }
}
