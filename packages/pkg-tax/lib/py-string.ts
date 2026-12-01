// Python `str` operations on code points. JS strings are UTF-16: `.length`, `.slice` and `<` count and
// order code units, which differ from Python for characters above U+FFFF (a surrogate pair is two code
// units, and U+10000 sorts above U+FFFF in Python but below it as `'\ud800\udc00' < '\uffff'` in JS).
import { PY_ISDIGIT_RANGES } from './py-isdigit-table';

/** `len(s)`: the number of code points. */
export function pyLen(s: string): number {
  let n = 0;
  for (const _ of s) n++;
  return n;
}

/** `s[:n]` for `n >= 0`: the first `n` code points. */
export function pySliceStart(s: string, n: number): string {
  let out = '';
  let i = 0;
  for (const ch of s) {
    if (i++ >= n) break;
    out += ch;
  }
  return out;
}

/** The sign of Python's `a < b`, `a == b`, `a > b` for strings: lexicographic by code point. */
export function pyCompare(a: string, b: string): -1 | 0 | 1 {
  const left = a[Symbol.iterator]();
  const right = b[Symbol.iterator]();
  for (;;) {
    const x = left.next();
    const y = right.next();
    if (x.done) return y.done ? 0 : -1;
    if (y.done) return 1;
    const cx = x.value.codePointAt(0)!;
    const cy = y.value.codePointAt(0)!;
    if (cx !== cy) return cx < cy ? -1 : 1;
  }
}

/** `s.rjust(width, '0')`: pads with ASCII zeros on the left up to `width` code points, never truncates. */
export function pyRjustZero(s: string, width: number): string {
  const missing = width - pyLen(s);
  return missing > 0 ? '0'.repeat(missing) + s : s;
}

function isDigitCodePoint(cp: number): boolean {
  const table = PY_ISDIGIT_RANGES;
  let low = 0;
  let high = table.length / 2 - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (cp < table[2 * mid]!) high = mid - 1;
    else if (cp > table[2 * mid + 1]!) low = mid + 1;
    else return true;
  }
  return false;
}

/** `s.isdigit()`: false for the empty string, true when every code point is a Python digit. */
export function pyIsDigit(s: string): boolean {
  if (s === '') return false;
  for (const ch of s) if (!isDigitCodePoint(ch.codePointAt(0)!)) return false;
  return true;
}
