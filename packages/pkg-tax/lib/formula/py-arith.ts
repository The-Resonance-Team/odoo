// `+ - * /` and unary `+ -` of Python numbers (int = BigInt, float = double, bool is an int). An int mixed
// with a float is converted first (`OverflowError` when it does not fit); int / int is the correctly
// rounded quotient of the exact ratio; any zero divisor raises `ZeroDivisionError`.
import { bigintToDouble, ratioToDouble } from './float-conversion';
import { PyZeroDivision, pyFloat, pyInt, raise, typeName, type PyValue } from './py-value';

export type ArithOperator = 'Add' | 'Sub' | 'Mult' | 'Div';

type Number_ = { int: bigint } | { float: number };

function asNumber(value: PyValue, operation: string): Number_ {
  switch (value.kind) {
    case 'int':
      return { int: value.v };
    case 'bool':
      return { int: value.v ? 1n : 0n };
    case 'float':
      return { float: value.v };
    default:
      return raise('type_error', { operation, type: typeName(value) });
  }
}

/** `float(int)`: the nearest double, `OverflowError` (`overflow_error`) when the int is too large. */
function intToFloat(n: bigint): number {
  const result = bigintToDouble(n);
  if (!Number.isFinite(result)) return raise('overflow_error', { operation: 'int_to_float' });
  return result;
}

const toFloat = (n: Number_): number => ('float' in n ? n.float : intToFloat(n.int));

function divideInts(a: bigint, b: bigint): number {
  if (a === 0n) return b < 0n ? -0 : 0;
  const result = b < 0n ? ratioToDouble(-a, -b) : ratioToDouble(a, b);
  if (!Number.isFinite(result)) return raise('overflow_error', { operation: 'division' });
  return result;
}

export function binary(op: ArithOperator, left: PyValue, right: PyValue): PyValue {
  const a = asNumber(left, op);
  const b = asNumber(right, op);
  if ('int' in a && 'int' in b) {
    switch (op) {
      case 'Add':
        return pyInt(a.int + b.int);
      case 'Sub':
        return pyInt(a.int - b.int);
      case 'Mult':
        return pyInt(a.int * b.int);
      case 'Div':
        if (b.int === 0n) throw new PyZeroDivision();
        return pyFloat(divideInts(a.int, b.int));
    }
  }
  const x = toFloat(a);
  const y = toFloat(b);
  switch (op) {
    case 'Add':
      return pyFloat(x + y);
    case 'Sub':
      return pyFloat(x - y);
    case 'Mult':
      return pyFloat(x * y);
    case 'Div':
      if (y === 0) throw new PyZeroDivision();
      return pyFloat(x / y);
  }
}

/** `-x` and `+x`: a bool becomes an int (`-True == -1`, `+True == 1`). */
export function unary(op: 'UAdd' | 'USub', operand: PyValue): PyValue {
  const n = asNumber(operand, op);
  if ('int' in n) return pyInt(op === 'USub' ? -n.int : n.int);
  return pyFloat(op === 'USub' ? -n.float : n.float);
}
