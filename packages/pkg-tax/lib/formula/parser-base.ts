// Token cursor shared by the parser layers. The grammar is split over a chain of abstract classes
// (base, operators, trailers, atoms, lambda, final parser) so that no module imports another one back.
import type { Expr, ExprContext, Name } from './ast';
import { FormulaFailure, syntaxError } from './errors';
import type { Token } from './tokenizer';

export abstract class ParserBase {
  protected pos = 0;
  protected depth = 0;

  /** `maxNesting` bounds the recursion of the rules that nest (stack safety, see `limits.ts`). */
  constructor(
    protected readonly tokens: readonly Token[],
    protected readonly maxNesting = Infinity,
  ) {}

  /** Runs one level of a nesting rule; past `maxNesting` levels the input is `nesting_too_deep`. */
  protected nested<T>(rule: () => T): T {
    if (this.depth >= this.maxNesting) {
      throw new FormulaFailure({ code: 'nesting_too_deep', params: { limit: this.maxNesting } });
    }
    this.depth++;
    try {
      return rule();
    } finally {
      this.depth--;
    }
  }

  /** `expression` rule: lambda, conditional expression or disjunction. */
  abstract expression(): Expr;
  /** `named_expression` rule: `NAME := expression` or an expression. */
  abstract namedExpression(): Expr;

  protected peek(offset = 0): Token {
    return this.tokens[Math.min(this.pos + offset, this.tokens.length - 1)]!;
  }

  protected next(): Token {
    const token = this.peek();
    if (this.pos < this.tokens.length - 1) this.pos++;
    return token;
  }

  protected fail(reason = 'invalid syntax'): never {
    return syntaxError(reason, this.peek().position);
  }

  protected isOp(value: string, offset = 0): boolean {
    const token = this.peek(offset);
    return token.type === 'OP' && token.value === value;
  }

  protected isKeyword(value: string, offset = 0): boolean {
    const token = this.peek(offset);
    return token.type === 'KEYWORD' && token.value === value;
  }

  protected acceptOp(value: string): boolean {
    if (!this.isOp(value)) return false;
    this.next();
    return true;
  }

  protected acceptKeyword(value: string): boolean {
    if (!this.isKeyword(value)) return false;
    this.next();
    return true;
  }

  protected expectOp(value: string): void {
    if (!this.acceptOp(value)) this.fail(`expected '${value}'`);
  }

  protected expectKeyword(value: string): void {
    if (!this.acceptKeyword(value)) this.fail(`expected '${value}'`);
  }

  protected expectName(): string {
    const token = this.peek();
    if (token.type !== 'NAME') this.fail('expected a name');
    this.next();
    return (token as Extract<Token, { type: 'NAME' }>).value;
  }

  /** `NAME ':='` ahead: an unparenthesised assignment expression. */
  protected atWalrus(): boolean {
    return this.peek().type === 'NAME' && this.isOp(':=', 1);
  }

  /** The current token ends a list of items (so a trailing comma is allowed before it). */
  protected atClosing(...closers: string[]): boolean {
    const token = this.peek();
    return token.type === 'OP' && closers.includes(token.value);
  }
}

/** Marks `node` as an assignment target (`ctx=Store`), or fails if it cannot be one. */
export function toStore(node: Expr, fail: () => never): Expr {
  const store: ExprContext = 'Store';
  switch (node.type) {
    case 'Name':
    case 'Attribute':
    case 'Subscript':
      return { ...node, ctx: store };
    case 'Starred':
      return { ...node, ctx: store, value: toStore(node.value, fail) };
    case 'Tuple':
    case 'List':
      return { ...node, ctx: store, elts: node.elts.map((elt) => toStore(elt, fail)) };
    default:
      return fail();
  }
}

export function loadName(id: string): Name {
  return { type: 'Name', id, ctx: 'Load' };
}
