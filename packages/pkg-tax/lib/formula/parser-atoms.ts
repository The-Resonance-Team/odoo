// Atoms: names, literals, strings, and the bracketed forms (groups, tuples, lists, sets, dicts and
// their comprehensions).
import type { Comprehension, Constant, Dict, Expr, JoinedStr } from './ast';
import { loadName, toStore } from './parser-base';
import { concatenateStrings } from './parser-fstring';
import { TrailerParser } from './parser-trailers';
import type { NumberValue } from './lex-number';
import type { StringToken } from './lex-string';

function numberConstant(number: NumberValue): Constant {
  const value =
    number.type === 'int'
      ? ({ type: 'int', value: number.value } as const)
      : number.type === 'float'
        ? ({ type: 'float', value: number.value } as const)
        : ({ type: 'complex', imag: number.imag } as const);
  return { type: 'Constant', value, kind: null };
}

const KEYWORD_CONSTANTS: Record<string, Constant['value']> = {
  True: { type: 'bool', value: true },
  False: { type: 'bool', value: false },
  None: { type: 'none' },
};

export abstract class AtomParser extends TrailerParser {
  /** Parses the text of an f-string replacement field. */
  protected abstract fieldExpression(text: string): Expr;
  /** `yield_expr` rule. */
  protected abstract yieldExpression(): Expr;

  protected atom(): Expr {
    const token = this.peek();
    switch (token.type) {
      case 'NAME':
        this.next();
        return loadName(token.value);
      case 'NUMBER':
        this.next();
        return numberConstant(token.number);
      case 'STRING':
        return this.strings();
      case 'KEYWORD': {
        const constant = KEYWORD_CONSTANTS[token.value];
        if (constant === undefined) return this.fail();
        this.next();
        return { type: 'Constant', value: constant, kind: null };
      }
      case 'OP':
        if (token.value === '(') return this.parenthesized();
        if (token.value === '[') return this.listDisplay();
        if (token.value === '{') return this.braceDisplay();
        if (token.value === '...') {
          this.next();
          return { type: 'Constant', value: { type: 'ellipsis' }, kind: null };
        }
        return this.fail();
      default:
        return this.fail();
    }
  }

  private strings(): Constant | JoinedStr {
    const tokens: StringToken[] = [];
    for (let token = this.peek(); token.type === 'STRING'; token = this.peek()) {
      tokens.push(token.string);
      this.next();
    }
    return concatenateStrings(tokens, (text) => this.fieldExpression(text));
  }

  /** `star_named_expression`: `*bitwise_or` or a named expression. */
  protected starNamedExpression(): Expr {
    if (this.acceptOp('*')) return { type: 'Starred', value: this.bitwiseOr(), ctx: 'Load' };
    return this.namedExpression();
  }

  /** Remaining items after `first` (comma separated, trailing comma allowed), then `closer`. */
  private items(first: Expr, closer: string): Expr[] {
    const elts = [first];
    while (this.acceptOp(',')) {
      if (this.isOp(closer)) break;
      elts.push(this.starNamedExpression());
    }
    this.expectOp(closer);
    return elts;
  }

  private parenthesized(): Expr {
    this.expectOp('(');
    if (this.acceptOp(')')) return { type: 'Tuple', elts: [], ctx: 'Load' };
    if (this.isKeyword('yield')) {
      const value = this.yieldExpression();
      this.expectOp(')');
      return value;
    }
    const first = this.starNamedExpression();
    if (this.isKeyword('for') || this.isKeyword('async')) {
      if (first.type === 'Starred') this.fail();
      const generators = this.comprehensions();
      this.expectOp(')');
      return { type: 'GeneratorExp', elt: first, generators };
    }
    if (!this.isOp(',')) {
      this.expectOp(')');
      if (first.type === 'Starred') this.fail('cannot use starred expression here');
      return first;
    }
    return { type: 'Tuple', elts: this.items(first, ')'), ctx: 'Load' };
  }

  private listDisplay(): Expr {
    this.expectOp('[');
    if (this.acceptOp(']')) return { type: 'List', elts: [], ctx: 'Load' };
    const first = this.starNamedExpression();
    if (this.isKeyword('for') || this.isKeyword('async')) {
      if (first.type === 'Starred') this.fail();
      const generators = this.comprehensions();
      this.expectOp(']');
      return { type: 'ListComp', elt: first, generators };
    }
    return { type: 'List', elts: this.items(first, ']'), ctx: 'Load' };
  }

  private braceDisplay(): Expr {
    this.expectOp('{');
    if (this.acceptOp('}')) return { type: 'Dict', keys: [], values: [] };
    if (this.isOp('**')) return this.dictRest({ type: 'Dict', keys: [], values: [] });
    if (this.isOp('*') || this.atWalrus()) return this.setRest(this.starNamedExpression());
    const first = this.expression();
    if (!this.acceptOp(':')) return this.setRest(first);
    const value = this.expression();
    if (this.isKeyword('for') || this.isKeyword('async')) {
      const generators = this.comprehensions();
      this.expectOp('}');
      return { type: 'DictComp', key: first, value, generators };
    }
    return this.dictRest({ type: 'Dict', keys: [first], values: [value] }, true);
  }

  private setRest(first: Expr): Expr {
    if (this.isKeyword('for') || this.isKeyword('async')) {
      if (first.type === 'Starred') this.fail();
      const generators = this.comprehensions();
      this.expectOp('}');
      return { type: 'SetComp', elt: first, generators };
    }
    return { type: 'Set', elts: this.items(first, '}') };
  }

  /** Remaining `key: value` and `**mapping` entries of a dict display, then the `}`. */
  private dictRest(dict: Dict, afterFirst = false): Dict {
    let needComma = afterFirst;
    while (!this.acceptOp('}')) {
      if (needComma) {
        this.expectOp(',');
        if (this.acceptOp('}')) break;
      }
      needComma = true;
      if (this.acceptOp('**')) {
        dict.keys.push(null);
        dict.values.push(this.bitwiseOr());
      } else {
        dict.keys.push(this.expression());
        this.expectOp(':');
        dict.values.push(this.expression());
      }
    }
    return dict;
  }

  protected comprehensions(): Comprehension[] {
    const clauses: Comprehension[] = [];
    while (this.isKeyword('for') || (this.isKeyword('async') && this.isKeyword('for', 1))) {
      const is_async = this.acceptKeyword('async');
      this.expectKeyword('for');
      const target = this.starTargets();
      this.expectKeyword('in');
      const iter = this.disjunction();
      const ifs: Expr[] = [];
      while (this.acceptKeyword('if')) ifs.push(this.disjunction());
      clauses.push({ type: 'comprehension', target, iter, ifs, is_async });
    }
    if (clauses.length === 0) this.fail();
    return clauses;
  }

  /** `star_targets` rule: one target, or several separated by commas (a tuple). */
  private starTargets(): Expr {
    const fail = (): never => this.fail('cannot assign to expression');
    const target = (): Expr => {
      const node = this.acceptOp('*')
        ? ({ type: 'Starred', value: this.bitwiseOr(), ctx: 'Load' } as const)
        : this.bitwiseOr();
      return toStore(node, fail);
    };
    const first = target();
    if (!this.isOp(',')) return first;
    const elts = [first];
    while (this.acceptOp(',')) {
      if (this.isKeyword('in')) break;
      elts.push(target());
    }
    return { type: 'Tuple', elts, ctx: 'Store' };
  }
}
