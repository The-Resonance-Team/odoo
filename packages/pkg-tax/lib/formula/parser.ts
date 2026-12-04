// Parser for `ast.parse(text, mode="eval")` (Python 3.12 expression grammar), a recursive descent over
// the tokens of `tokenize`. The grammar rules are spread over the abstract layers it extends; this
// class adds the top-level rules and the entry point.
import type { Expr, Expression } from './ast';
import { LambdaParser } from './parser-lambda';
import { tokenize } from './tokenizer';

class Parser extends LambdaParser {
  expression(): Expr {
    return this.nested(() => this.expressionRule());
  }

  private expressionRule(): Expr {
    if (this.acceptKeyword('lambda')) return this.lambdef();
    const body = this.disjunction();
    if (!this.acceptKeyword('if')) return body;
    const test = this.disjunction();
    this.expectKeyword('else');
    return { type: 'IfExp', test, body, orelse: this.expression() };
  }

  namedExpression(): Expr {
    if (!this.atWalrus()) return this.expression();
    const target = { type: 'Name', id: this.expectName(), ctx: 'Store' } as const;
    this.expectOp(':=');
    return { type: 'NamedExpr', target, value: this.expression() };
  }

  protected yieldExpression(): Expr {
    this.expectKeyword('yield');
    if (this.acceptKeyword('from')) return { type: 'YieldFrom', value: this.expression() };
    const token = this.peek();
    const bare =
      token.type === 'ENDMARKER' ||
      token.type === 'NEWLINE' ||
      (token.type === 'OP' && token.value === ')');
    return { type: 'Yield', value: bare ? null : this.starExpressions() };
  }

  /** `star_expressions` rule: comma separated items, a tuple when there is a comma. */
  private starExpressions(): Expr {
    const first = this.starExpression();
    if (!this.isOp(',')) return first;
    const elts = [first];
    while (this.acceptOp(',')) {
      const token = this.peek();
      if (token.type === 'ENDMARKER' || token.type === 'NEWLINE' || this.isOp(')')) break;
      elts.push(this.starExpression());
    }
    return { type: 'Tuple', elts, ctx: 'Load' };
  }

  private starExpression(): Expr {
    if (this.acceptOp('*')) return { type: 'Starred', value: this.bitwiseOr(), ctx: 'Load' };
    return this.expression();
  }

  protected fieldExpression(text: string): Expr {
    const parser = new Parser(tokenize(text, true), this.maxNesting - this.depth);
    const value = parser.isKeyword('yield') ? parser.yieldExpression() : parser.starExpressions();
    if (parser.peek().type !== 'ENDMARKER') parser.fail();
    return value;
  }

  /** `eval: expressions NEWLINE* ENDMARKER`. */
  parseEval(): Expression {
    const first = this.expression();
    let body = first;
    if (this.isOp(',')) {
      const elts = [first];
      while (this.acceptOp(',')) {
        if (this.peek().type === 'NEWLINE' || this.peek().type === 'ENDMARKER') break;
        elts.push(this.expression());
      }
      body = { type: 'Tuple', elts, ctx: 'Load' };
    }
    while (this.peek().type === 'NEWLINE') this.next();
    if (this.peek().type !== 'ENDMARKER') this.fail();
    return { type: 'Expression', body };
  }
}

/** The AST of `source`; throws `FormulaFailure` (code `invalid_formula`, `unsupported_escape`, or `nesting_too_deep` past `maxNesting`). */
export function parseEvalSource(source: string, maxNesting = Infinity): Expression {
  return new Parser(tokenize(source), maxNesting).parseEval();
}
