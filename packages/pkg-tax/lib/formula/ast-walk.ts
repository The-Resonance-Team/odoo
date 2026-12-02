// Child fields of every node type in Python's `_fields` order, for `NodeTransformer.generic_visit`.
// Operators and `ctx` are plain strings in this AST and are not children here.
import type { AstNode } from './ast';

const CHILD_FIELDS: Record<AstNode['type'], readonly string[]> = {
  Expression: ['body'],
  Name: [],
  Constant: [],
  BoolOp: ['values'],
  NamedExpr: ['target', 'value'],
  BinOp: ['left', 'right'],
  UnaryOp: ['operand'],
  Lambda: ['args', 'body'],
  IfExp: ['test', 'body', 'orelse'],
  Dict: ['keys', 'values'],
  Set: ['elts'],
  ListComp: ['elt', 'generators'],
  SetComp: ['elt', 'generators'],
  DictComp: ['key', 'value', 'generators'],
  GeneratorExp: ['elt', 'generators'],
  Await: ['value'],
  Yield: ['value'],
  YieldFrom: ['value'],
  Compare: ['left', 'comparators'],
  Call: ['func', 'args', 'keywords'],
  FormattedValue: ['value', 'format_spec'],
  JoinedStr: ['values'],
  Attribute: ['value'],
  Subscript: ['value', 'slice'],
  Starred: ['value'],
  List: ['elts'],
  Tuple: ['elts'],
  Slice: ['lower', 'upper', 'step'],
  comprehension: ['target', 'iter', 'ifs'],
  keyword: ['value'],
  arg: [],
  arguments: ['posonlyargs', 'args', 'vararg', 'kwonlyargs', 'kw_defaults', 'kwarg', 'defaults'],
};

const isNode = (value: unknown): value is AstNode =>
  typeof value === 'object' && value !== null && 'type' in value;

/**
 * `ast.NodeTransformer.generic_visit`: replaces every child, in field order, by `visit(child)`.
 * Absent children (`None` in a list or field) are left alone.
 */
export function mapChildren(node: AstNode, visit: (child: AstNode) => AstNode): void {
  const record = node as unknown as Record<string, unknown>;
  for (const field of CHILD_FIELDS[node.type]) {
    const value = record[field];
    if (Array.isArray(value)) {
      value.forEach((item, index) => {
        if (isNode(item)) value[index] = visit(item);
      });
    } else if (isNode(value)) {
      record[field] = visit(value);
    }
  }
}
