// Decoding of the text between the quotes of a string literal (CPython `decode_unicode_with_escapes`
// and `_PyBytes_DecodeEscape`). `\N{NAME}` never reaches this module: the scanner rejects it.
import { syntaxError } from './errors';

const SIMPLE: Record<string, number> = {
  '\\': 92,
  "'": 39,
  '"': 34,
  a: 7,
  b: 8,
  f: 12,
  n: 10,
  r: 13,
  t: 9,
  v: 11,
};

const HEX = /^[0-9a-fA-F]+$/;

function hexValue(body: string, from: number, length: number, what: string): number {
  const digits = body.slice(from, from + length);
  if (digits.length !== length || !HEX.test(digits)) syntaxError(`truncated ${what} escape`);
  return parseInt(digits, 16);
}

/** Python `str` value as code points: a lone surrogate from `\ud800` stays one code point. */
export function decodeStr(body: string): number[] {
  const out: number[] = [];
  let i = 0;
  while (i < body.length) {
    const cp = body.codePointAt(i)!;
    i += cp > 0xffff ? 2 : 1;
    if (cp !== 92) {
      out.push(cp);
      continue;
    }
    const c = body[i];
    if (c === undefined) {
      out.push(92);
    } else if (c === '\n') {
      i += 1;
    } else if (c in SIMPLE) {
      out.push(SIMPLE[c]!);
      i += 1;
    } else if (c >= '0' && c <= '7') {
      const octal = /^[0-7]{1,3}/.exec(body.slice(i))![0];
      out.push(parseInt(octal, 8));
      i += octal.length;
    } else if (c === 'x' || c === 'u' || c === 'U') {
      const length = c === 'x' ? 2 : c === 'u' ? 4 : 8;
      const value = hexValue(body, i + 1, length, `\\${c}`);
      if (value > 0x10ffff) syntaxError('illegal Unicode character');
      out.push(value);
      i += 1 + length;
    } else {
      out.push(92); // unknown escape: the backslash stays (a warning in CPython, not an error)
    }
  }
  return out;
}

/** A `bytes` value as a string of characters 0-255. `\u`, `\U` and `\N` are not escapes in bytes. */
export function decodeBytes(body: string): string {
  let out = '';
  let i = 0;
  while (i < body.length) {
    const c = body[i++]!;
    if (c > '\u007f') syntaxError('bytes can only contain ASCII literal characters');
    if (c !== '\\') {
      out += c;
      continue;
    }
    const e = body[i];
    if (e === undefined) {
      out += c;
    } else if (e === '\n') {
      i += 1;
    } else if (e in SIMPLE) {
      out += String.fromCharCode(SIMPLE[e]!);
      i += 1;
    } else if (e >= '0' && e <= '7') {
      const octal = /^[0-7]{1,3}/.exec(body.slice(i))![0];
      out += String.fromCharCode(parseInt(octal, 8) & 0xff);
      i += octal.length;
    } else if (e === 'x') {
      out += String.fromCharCode(hexValue(body, i + 1, 2, '\\x'));
      i += 3;
    } else {
      out += c; // unknown escape: the backslash stays, the next character is read normally
    }
  }
  return out;
}
