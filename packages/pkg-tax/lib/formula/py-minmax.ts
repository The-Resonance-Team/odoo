// Python's builtin `min` and `max` of positional arguments (`safe_eval/expression.py` allows no keywords).
// All arguments are evaluated first. One argument is an iterable: a dict gives its keys (the field names, as
// strs) and a str its characters; `ValueError` when it is empty, `TypeError` for any other type. No argument
// is a `TypeError`. The first item starts as the best; only a strictly smaller (min) or larger (max) later
// one replaces it, so ties keep the first value and its type.
import { compareOrder } from './py-compare';
import { isTruthy, pyStr, raise, typeName, type PyValue } from './py-value';

function itemsOf(name: 'min' | 'max', args: readonly PyValue[]): readonly PyValue[] {
  if (args.length !== 1) return raise('type_error', { function: name, arguments: args.length });
  const only = args[0]!;
  const items =
    only.kind === 'dict'
      ? [...only.entries.keys()].map(pyStr)
      : only.kind === 'str'
        ? [...only.v].map(pyStr)
        : raise('type_error', { function: name, type: typeName(only) });
  return items.length > 0 ? items : raise('value_error', { function: name });
}

export function pyMinMax(name: 'min' | 'max', args: readonly PyValue[]): PyValue {
  const items = args.length >= 2 ? args : itemsOf(name, args);
  let best = items[0]!;
  for (const item of items.slice(1)) {
    if (isTruthy(compareOrder(name === 'min' ? 'Lt' : 'Gt', item, best))) best = item;
  }
  return best;
}
