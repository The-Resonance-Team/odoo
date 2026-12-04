// Ordering comparisons of Python numbers (`< <= > >=`). bool counts as int, and an int is compared with a
// float exactly, never by converting the int to a double (`2**53 + 1 > 2.0**53` is True).
import { pyCompare } from '../py-string';
import { pyBool, raise, typeName, type PyValue } from './py-value';

export type OrderOperator = 'Lt' | 'LtE' | 'Gt' | 'GtE';

/** `-1`, `0` or `1`, or `undefined` when the float is nan. Exact: the float is cut at its integer part. */
function compareIntFloat(n: bigint, f: number): -1 | 0 | 1 | undefined {
  if (Number.isNaN(f)) return undefined;
  if (f === Infinity) return -1;
  if (f === -Infinity) return 1;
  const whole = Math.floor(f); // exact: a double
  const floor = BigInt(whole);
  if (n < floor) return -1;
  if (n > floor) return 1; // n >= floor + 1 > f
  return f > whole ? -1 : 0;
}

/** Python's three-way comparison of two numbers; `undefined` when a nan is involved (every order is False). */
function compareNumbers(a: PyValue, b: PyValue): -1 | 0 | 1 | undefined {
  const x =
    a.kind === 'bool' ? (a.v ? 1n : 0n) : a.kind === 'int' ? a.v : a.kind === 'float' ? a.v : null;
  const y =
    b.kind === 'bool' ? (b.v ? 1n : 0n) : b.kind === 'int' ? b.v : b.kind === 'float' ? b.v : null;
  if (x === null || y === null) {
    const bad = x === null ? a : b;
    return raise('type_error', { operation: 'compare', type: typeName(bad) });
  }
  if (typeof x === 'bigint' && typeof y === 'bigint') return x < y ? -1 : x > y ? 1 : 0;
  if (typeof x === 'number' && typeof y === 'number') {
    if (Number.isNaN(x) || Number.isNaN(y)) return undefined;
    return x < y ? -1 : x > y ? 1 : 0;
  }
  if (typeof x === 'bigint') return compareIntFloat(x, y as number);
  const flipped = compareIntFloat(y as bigint, x);
  return flipped === undefined ? undefined : flipped === 0 ? 0 : flipped === 1 ? -1 : 1;
}

/** `a < b` and the other three orders; the result is a Python bool. Two strs compare by code point; None, dict and a str with a number raise `type_error`. */
export function compareOrder(op: OrderOperator, a: PyValue, b: PyValue): PyValue {
  const order = a.kind === 'str' && b.kind === 'str' ? pyCompare(a.v, b.v) : compareNumbers(a, b);
  if (order === undefined) return pyBool(false);
  switch (op) {
    case 'Lt':
      return pyBool(order < 0);
    case 'LtE':
      return pyBool(order <= 0);
    case 'Gt':
      return pyBool(order > 0);
    case 'GtE':
      return pyBool(order >= 0);
  }
}
