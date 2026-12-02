// Limits of the formula module (ADR 0013). Odoo has none of them (docs/DIFF.md): they bound the work a
// stored formula can cause. A violation is a typed error, never a partial value and never 0.0.
import type { AstNode } from './ast';
import { mapChildren } from './ast-walk';
import { FormulaFailure } from './errors';

/** Length of the stripped formula in UTF-16 code units (`String.length`), checked before tokenizing. */
export const MAX_FORMULA_LENGTH = 4096;
/** Expression nodes of the parsed tree (operators, contexts, comprehensions and keywords not counted). */
export const MAX_AST_NODES = 1000;
/** Nesting depth of expression nodes: the root expression is depth 1. */
export const MAX_NESTING_DEPTH = 64;
/** Evaluation time in milliseconds of the injected clock. */
export const MAX_EVAL_MILLISECONDS = 50;
/**
 * Recursion bound of the parser rules that nest (parentheses, unary operators, `not`, `**`), so that a
 * pathological text cannot exhaust the stack before the depth of the tree is measured. Not a formula
 * limit: texts that nest deeper than `MAX_NESTING_DEPTH` are rejected by `measureTree` anyway.
 */
export const MAX_PARSER_NESTING = 200;

const fail = (code: 'formula_too_long' | 'too_many_nodes' | 'nesting_too_deep', limit: number) =>
  new FormulaFailure({ code, params: { limit } });

export function checkLength(text: string): void {
  if (text.length > MAX_FORMULA_LENGTH) throw fail('formula_too_long', MAX_FORMULA_LENGTH);
}

const NOT_EXPRESSIONS = new Set(['Expression', 'comprehension', 'keyword', 'arguments', 'arg']);

/** Throws `too_many_nodes` or `nesting_too_deep` as soon as the tree is known to exceed a limit. */
export function checkTreeSize(root: AstNode): void {
  let nodes = 0;
  const walk = (node: AstNode, depth: number): void => {
    const isExpression = !NOT_EXPRESSIONS.has(node.type);
    const here = isExpression ? depth + 1 : depth;
    if (isExpression) {
      nodes++;
      if (nodes > MAX_AST_NODES) throw fail('too_many_nodes', MAX_AST_NODES);
      if (here > MAX_NESTING_DEPTH) throw fail('nesting_too_deep', MAX_NESTING_DEPTH);
    }
    mapChildren(node, (child) => {
      walk(child, here);
      return child;
    });
  };
  walk(root, 0);
}

/** A stopwatch on an injected clock (pkg-tax never reads the time itself). No clock: never expires. */
export class Deadline {
  private readonly start: number;

  constructor(private readonly clock: (() => number) | undefined) {
    this.start = clock ? clock() : 0;
  }

  check(): void {
    if (this.clock && this.clock() - this.start > MAX_EVAL_MILLISECONDS) {
      throw new FormulaFailure({
        code: 'evaluation_timeout',
        params: { limit: MAX_EVAL_MILLISECONDS },
      });
    }
  }
}
