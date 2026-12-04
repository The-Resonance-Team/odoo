// `TaxFormulaValidator` of `account_tax_python/tools/formula_utils.py:64-118`: the first problem found in
// `NodeVisitor` order is the error. The tree must come from `ProductUomFieldRewriter` (no `Attribute`).
import type { AstNode, Constant, Expr, Expression } from './ast';
import type { FormulaError } from './errors';

const ALLOWED_FUNCS = ['min', 'max'];
const ALLOWED_NAMES = ['price_unit', 'quantity', 'base', 'product', 'uom'];
/** Node classes of `_NODE_WHITELIST`, including the operator classes. */
const WHITELIST = new Set([
  'Expression',
  'Name',
  'Call',
  'Subscript',
  'Constant',
  'BinOp',
  'Add',
  'Sub',
  'Mult',
  'Div',
  'BoolOp',
  'And',
  'Or',
  'Compare',
  'Lt',
  'LtE',
  'Gt',
  'GtE',
  'UnaryOp',
  'UAdd',
  'USub',
]);

class Rejected extends Error {
  constructor(readonly error: FormulaError) {
    super(error.code);
  }
}

const reject = (code: FormulaError['code'], params: FormulaError['params'] = {}): never => {
  throw new Rejected({ code, params });
};

/** `visit`: a node class outside the whitelist is rejected before anything below it is looked at. */
function visitClass(name: string): void {
  if (!WHITELIST.has(name)) reject('invalid_node', { node: name });
}

function visitConstant(node: Constant): void {
  const kind = node.value.type;
  if (kind !== 'int' && kind !== 'float' && kind !== 'none' && kind !== 'bool')
    reject('constant_type');
}

function isStr(node: Expr): boolean {
  return node.type === 'Constant' && node.value.type === 'str';
}

function visit(node: AstNode): void {
  visitClass(node.type);
  switch (node.type) {
    case 'Constant':
      return visitConstant(node);
    case 'Name':
      if (!ALLOWED_NAMES.includes(node.id)) reject('unknown_identifier', { name: node.id });
      if (node.ctx !== 'Load') reject('write_access');
      return;
    case 'Call':
      if (
        node.func.type !== 'Name' ||
        !ALLOWED_FUNCS.includes(node.func.id) ||
        node.func.ctx !== 'Load'
      ) {
        reject('unknown_function');
      }
      // The function name is not visited: min and max are not allowed as plain names.
      for (const arg of node.args) visit(arg);
      if (node.keywords.length > 0) reject('kwargs_not_allowed');
      return;
    case 'Subscript':
      if (
        node.value.type !== 'Name' ||
        !['product', 'uom'].includes(node.value.id) ||
        !isStr(node.slice) ||
        node.ctx !== 'Load'
      ) {
        reject('subscript_form');
      }
      return visit(node.value);
    case 'BinOp':
      visit(node.left);
      visitClass(node.op);
      return visit(node.right);
    case 'BoolOp':
      visitClass(node.op);
      return node.values.forEach(visit);
    case 'Compare':
      visit(node.left);
      node.ops.forEach(visitClass);
      return node.comparators.forEach(visit);
    case 'UnaryOp':
      visitClass(node.op);
      return visit(node.operand);
    case 'Expression':
      return visit(node.body);
    default:
      // Unreachable: `visitClass` rejected every other class.
      return reject('invalid_node', { node: node.type });
  }
}

/** The error of the first problem in `tree`, or null when every node is allowed. */
export function validateTree(tree: Expression): FormulaError | null {
  try {
    visit(tree);
    return null;
  } catch (error) {
    if (error instanceof Rejected) return error.error;
    throw error;
  }
}
