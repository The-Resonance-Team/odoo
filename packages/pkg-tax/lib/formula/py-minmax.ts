// Python's builtin `min` and `max` of positional arguments (`safe_eval/expression.py` allows no keywords).
// All arguments are evaluated first. One argument would be an iterable and nothing in this model is, so
// it is a `type_error` like no argument. The first argument starts as the best; only a strictly smaller
// (min) or larger (max) later one replaces it, so ties keep the first value and its type.
import { compareOrder } from './py-compare';
import { isTruthy, raise, type PyValue } from './py-value';

export function pyMinMax(name: 'min' | 'max', args: readonly PyValue[]): PyValue {
  if (args.length < 2) return raise('type_error', { function: name, arguments: args.length });
  let best = args[0]!;
  for (const item of args.slice(1)) {
    if (isTruthy(compareOrder(name === 'min' ? 'Lt' : 'Gt', item, best))) best = item;
  }
  return best;
}
