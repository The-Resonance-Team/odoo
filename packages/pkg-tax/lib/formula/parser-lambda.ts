// `lambda` expressions: the parameter list grammar (positional-only `/`, `*args`, bare `*`, keyword-only
// parameters, `**kwargs`, defaults) and the body. Lambdas are rejected by the validator, but they must
// parse exactly like Python so that accepted formulas and rewriter field collection do not differ.
import type { Arg, Arguments, Expr } from './ast';
import { AtomParser } from './parser-atoms';

export abstract class LambdaParser extends AtomParser {
  /** `lambdef` rule, after the `lambda` keyword. */
  protected lambdef(): Expr {
    const args = this.lambdaParameters();
    this.expectOp(':');
    return { type: 'Lambda', args, body: this.expression() };
  }

  private lambdaParameters(): Arguments {
    const result: Arguments = {
      type: 'arguments',
      posonlyargs: [],
      args: [],
      vararg: null,
      kwonlyargs: [],
      kw_defaults: [],
      kwarg: null,
      defaults: [],
    };
    let positional: Arg[] = [];
    let seenDefault = false;
    let seenSlash = false;
    let afterStar = false;
    let bareStar = false;
    while (!this.isOp(':')) {
      if (this.acceptOp('/')) {
        if (seenSlash || afterStar || positional.length === 0) this.fail('invalid syntax');
        seenSlash = true;
        result.posonlyargs = positional;
        positional = [];
      } else if (this.acceptOp('*')) {
        if (afterStar) this.fail('* argument may appear only once');
        afterStar = true;
        if (this.peek().type === 'NAME') result.vararg = { type: 'arg', arg: this.expectName() };
        else bareStar = true;
        if (this.isOp('=')) this.fail('var-positional argument cannot have default value');
      } else if (this.acceptOp('**')) {
        result.kwarg = { type: 'arg', arg: this.expectName() };
        this.acceptOp(',');
        if (!this.isOp(':')) this.fail('arguments cannot follow var-keyword argument');
        break;
      } else {
        const arg: Arg = { type: 'arg', arg: this.expectName() };
        const value = this.acceptOp('=') ? this.expression() : null;
        if (afterStar) {
          bareStar = false;
          result.kwonlyargs.push(arg);
          result.kw_defaults.push(value);
        } else {
          if (value !== null) seenDefault = true;
          else if (seenDefault) this.fail('non-default argument follows default argument');
          if (value !== null) result.defaults.push(value);
          positional.push(arg);
        }
      }
      if (!this.isOp(':')) this.expectOp(',');
    }
    if (bareStar) this.fail('named arguments must follow bare *');
    result.args = positional;
    return result;
  }
}
