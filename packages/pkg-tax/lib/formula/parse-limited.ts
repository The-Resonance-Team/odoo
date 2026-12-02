// `ast.parse(text, mode="eval")` under the limits of `limits.ts`: length first (before tokenizing), then the
// parse with a bounded recursion, then the node count and depth of the tree, before any validation.
import type { Expression } from './ast';
import { FormulaFailure, type FormulaError } from './errors';
import { checkLength, checkTreeSize, MAX_PARSER_NESTING } from './limits';
import { parseEvalSource } from './parser';

export type ParsedOrError = { ok: true; tree: Expression } | { ok: false; error: FormulaError };

export function parseWithLimits(text: string): ParsedOrError {
  try {
    checkLength(text);
    const tree = parseEvalSource(text, MAX_PARSER_NESTING);
    checkTreeSize(tree);
    return { ok: true, tree };
  } catch (error) {
    if (error instanceof FormulaFailure) return { ok: false, error: error.error };
    throw error;
  }
}
