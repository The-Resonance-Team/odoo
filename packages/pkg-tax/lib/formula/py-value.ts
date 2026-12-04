// The Python values a tax formula can produce (ADR 0013): int (arbitrary precision), float (IEEE double),
// bool, None and the opaque dict of the bare names `product` and `uom`. Strings exist only as subscript
// keys and as the keys that `min`/`max` of a dict (or of a str) return. Python errors are thrown as `FormulaFailure` (typed codes) or `PyZeroDivision`.
import { FormulaFailure, type FormulaErrorCode, type FormulaErrorParams } from './errors';

export type PyValue =
  | { kind: 'int'; v: bigint }
  | { kind: 'float'; v: number }
  | { kind: 'bool'; v: boolean }
  | { kind: 'none' }
  | { kind: 'str'; v: string }
  | { kind: 'dict'; entries: ReadonlyMap<string, PyValue> };

/** Python's `ZeroDivisionError`: the whole evaluation then gives the float 0.0 (`_eval_tax_amount_formula`). */
export class PyZeroDivision extends Error {
  constructor() {
    super('ZeroDivisionError');
    this.name = 'PyZeroDivision';
  }
}

export const NONE: PyValue = { kind: 'none' };
export const pyInt = (v: bigint): PyValue => ({ kind: 'int', v });
export const pyFloat = (v: number): PyValue => ({ kind: 'float', v });
export const pyStr = (v: string): PyValue => ({ kind: 'str', v });
export const pyBool = (v: boolean): PyValue => ({ kind: 'bool', v });

export function raise(code: FormulaErrorCode, params: FormulaErrorParams = {}): never {
  throw new FormulaFailure({ code, params });
}

/** `bool(value)`. Only 0, 0.0, -0.0, False, None, the empty str and the empty dict are falsy (nan and inf are truthy). */
export function isTruthy(value: PyValue): boolean {
  switch (value.kind) {
    case 'int':
      return value.v !== 0n;
    case 'float':
      return value.v !== 0;
    case 'bool':
      return value.v;
    case 'none':
      return false;
    case 'str':
      return value.v.length > 0;
    case 'dict':
      return value.entries.size > 0;
  }
}

/** The kind name used in `type_error` parameters (Python's type name). */
export function typeName(value: PyValue): string {
  return value.kind === 'none' ? 'NoneType' : value.kind;
}
