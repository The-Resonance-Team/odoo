// Call arguments and subscript slices, the two trailers of `primary` that have their own grammar.
import type { Comprehension, Expr, Keyword } from './ast';
import { OperatorParser } from './parser-operators';

export abstract class TrailerParser extends OperatorParser {
  /** `for_if_clauses` rule: at least one `for` clause. */
  protected abstract comprehensions(): Comprehension[];

  protected callArguments(): { args: Expr[]; keywords: Keyword[] } {
    const args: Expr[] = [];
    const keywords: Keyword[] = [];
    let seenKeyword = false;
    let seenDoubleStar = false;
    while (!this.acceptOp(')')) {
      if (this.acceptOp('*')) {
        if (seenDoubleStar)
          this.fail('iterable argument unpacking follows keyword argument unpacking');
        args.push({ type: 'Starred', value: this.expression(), ctx: 'Load' });
      } else if (this.acceptOp('**')) {
        seenDoubleStar = true;
        keywords.push({ type: 'keyword', arg: null, value: this.expression() });
      } else if (this.peek().type === 'NAME' && this.isOp('=', 1)) {
        const arg = this.expectName();
        this.next();
        seenKeyword = true;
        keywords.push({ type: 'keyword', arg, value: this.expression() });
      } else {
        if (seenKeyword || seenDoubleStar)
          this.fail('positional argument follows keyword argument');
        const elt = this.namedExpression();
        if (this.isKeyword('for') || this.isKeyword('async')) {
          // A generator expression is only an argument by itself: `f(x for x in y)`.
          if (args.length > 0) this.fail('Generator expression must be parenthesized');
          const generators = this.comprehensions();
          this.expectOp(')');
          return { args: [{ type: 'GeneratorExp', elt, generators }], keywords };
        }
        args.push(elt);
      }
      if (!this.isOp(')')) this.expectOp(',');
    }
    return { args, keywords };
  }

  protected slices(): Expr {
    const items: Expr[] = [];
    let sawComma = false;
    do {
      if (this.isOp(']')) break;
      items.push(this.sliceItem());
    } while ((sawComma = this.acceptOp(',')));
    this.expectOp(']');
    if (items.length === 0) this.fail();
    const only = items[0]!;
    if (items.length === 1 && !sawComma && only.type !== 'Starred') return only;
    return { type: 'Tuple', elts: items, ctx: 'Load' };
  }

  private sliceItem(): Expr {
    if (this.acceptOp('*')) return { type: 'Starred', value: this.expression(), ctx: 'Load' };
    let lower: Expr | null = null;
    if (!this.isOp(':')) {
      const walrus = this.atWalrus();
      const first = this.namedExpression();
      if (!this.isOp(':')) return first;
      if (walrus) this.fail();
      lower = first;
    }
    this.expectOp(':');
    const upper = this.atSliceEnd() ? null : this.expression();
    const step = this.acceptOp(':') && !this.atSliceEnd() ? this.expression() : null;
    return { type: 'Slice', lower, upper, step };
  }

  private atSliceEnd(): boolean {
    return this.isOp(':') || this.isOp(',') || this.isOp(']');
  }
}
