// Evaluator of a validated formula tree (`safe_eval/expression.py` `expr_eval` restricted to the whitelist of
// `TaxFormulaValidator`): Expression, Name, Call (`min`, `max`), Subscript, Constant, BinOp, BoolOp, Compare
// and UnaryOp. No `eval`, no `Function`: the tree is walked. Python errors are thrown (`FormulaFailure`,
// `PyZeroDivision`) and never produce a partial value.
import type { Expr } from './ast';
import { Deadline } from './limits';
import { binary, unary } from './py-arith';
import { compareOrder } from './py-compare';
import { pyMinMax } from './py-minmax';
import { NONE, isTruthy, pyBool, pyFloat, pyInt, raise, type PyValue } from './py-value';

export interface Env {
  names: ReadonlyMap<string, PyValue>;
  deadline: Deadline;
}

function evaluateCompare(node: Extract<Expr, { type: 'Compare' }>, env: Env): PyValue {
  let left = evaluate(node.left, env);
  let result: PyValue = pyBool(true);
  for (let i = 0; i < node.ops.length; i++) {
    const op = node.ops[i]!;
    if (op !== 'Lt' && op !== 'LtE' && op !== 'Gt' && op !== 'GtE') {
      return raise('invalid_node', { node: op });
    }
    const right = evaluate(node.comparators[i]!, env);
    result = compareOrder(op, left, right);
    env.deadline.check();
    if (!isTruthy(result)) return result;
    left = right;
  }
  return result;
}

function evaluateSubscript(node: Extract<Expr, { type: 'Subscript' }>, env: Env): PyValue {
  const key = node.slice;
  if (node.value.type !== 'Name' || key.type !== 'Constant' || key.value.type !== 'str') {
    return raise('subscript_form');
  }
  const container = evaluate(node.value, env);
  const found = container.kind === 'dict' ? container.entries.get(key.value.value) : undefined;
  return found ?? raise('key_error', { key: key.value.value });
}

export function evaluate(node: Expr, env: Env): PyValue {
  env.deadline.check();
  switch (node.type) {
    case 'Constant': {
      const value = node.value;
      switch (value.type) {
        case 'int':
          return pyInt(value.value);
        case 'float':
          return pyFloat(value.value);
        case 'bool':
          return pyBool(value.value);
        case 'none':
          return NONE;
        default:
          return raise('constant_type');
      }
    }
    case 'Name':
      return env.names.get(node.id) ?? raise('unknown_identifier', { name: node.id });
    case 'BinOp': {
      if (node.op !== 'Add' && node.op !== 'Sub' && node.op !== 'Mult' && node.op !== 'Div') {
        return raise('invalid_node', { node: node.op });
      }
      const left = evaluate(node.left, env);
      const result = binary(node.op, left, evaluate(node.right, env));
      env.deadline.check();
      return result;
    }
    case 'UnaryOp': {
      if (node.op !== 'UAdd' && node.op !== 'USub') return raise('invalid_node', { node: node.op });
      const result = unary(node.op, evaluate(node.operand, env));
      env.deadline.check();
      return result;
    }
    case 'BoolOp': {
      // `and` returns the first falsy value, `or` the first truthy one, else the last value.
      const stopOn = node.op === 'Or';
      let value: PyValue = NONE;
      for (const operand of node.values) {
        value = evaluate(operand, env);
        if (isTruthy(value) === stopOn) return value;
      }
      return value;
    }
    case 'Compare':
      return evaluateCompare(node, env);
    case 'Call': {
      if (node.func.type !== 'Name' || (node.func.id !== 'min' && node.func.id !== 'max')) {
        return raise('unknown_function');
      }
      if (node.keywords.length > 0) return raise('kwargs_not_allowed');
      const args = node.args.map((arg) => evaluate(arg, env));
      const result = pyMinMax(node.func.id, args);
      env.deadline.check();
      return result;
    }
    case 'Subscript':
      return evaluateSubscript(node, env);
    default:
      return raise('invalid_node', { node: node.type });
  }
}
