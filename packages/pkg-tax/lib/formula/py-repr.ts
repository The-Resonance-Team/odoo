// Python's `repr` of floats, imaginary numbers, str and bytes, as `ast.unparse` writes constants.
// `floatRepr` of the package is `%.*f` (Odoo's float_repr) and is not this.

/** `repr(float)`: shortest digits that round-trip, `1e+16` and `1e-05` style exponents, `inf`, `nan`. */
export function pyFloatRepr(value: number): string {
  if (Number.isNaN(value)) return 'nan';
  if (value === Infinity) return 'inf';
  if (value === -Infinity) return '-inf';
  if (value === 0) return Object.is(value, -0) ? '-0.0' : '0.0';
  const sign = value < 0 ? '-' : '';
  const [mantissa, exponentText] = Math.abs(value).toExponential().split('e') as [string, string];
  const digits = mantissa.replace('.', '');
  const exponent = parseInt(exponentText, 10);
  if (exponent < -4 || exponent >= 16) {
    const fraction = digits.length > 1 ? `.${digits.slice(1)}` : '';
    const magnitude = String(Math.abs(exponent)).padStart(2, '0');
    return `${sign}${digits[0]}${fraction}e${exponent < 0 ? '-' : '+'}${magnitude}`;
  }
  const pointAt = exponent + 1;
  if (pointAt <= 0) return `${sign}0.${'0'.repeat(-pointAt)}${digits}`;
  if (pointAt >= digits.length) return `${sign}${digits}${'0'.repeat(pointAt - digits.length)}.0`;
  return `${sign}${digits.slice(0, pointAt)}.${digits.slice(pointAt)}`;
}

/** The imaginary part as `repr(complex(0, x))` writes it before the `j`: `1`, `1.5`, `1e+16`, `inf`. */
export function pyImagRepr(imag: number): string {
  return `${pyFloatRepr(imag).replace(/\.0$/, '')}j`;
}

const NON_PRINTABLE = /^[\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Cn}\p{Zl}\p{Zp}\p{Zs}]$/u;
export const hex = (n: number, width: number): string => n.toString(16).padStart(width, '0');

/** `str.isprintable()` of one code point: not a control, format, surrogate, private, unassigned or separator (the space is printable). */
export function isPrintable(cp: number): boolean {
  return (
    cp === 32 ||
    (cp > 32 && cp < 127) ||
    (cp >= 127 && !NON_PRINTABLE.test(String.fromCodePoint(cp)))
  );
}

function quoteFor(hasSingle: boolean, hasDouble: boolean): string {
  return hasSingle && !hasDouble ? '"' : "'";
}

/** `repr(str)` of a Python str given as code points (or as a JS string). */
export function pyStrRepr(text: string | readonly number[]): string {
  const codePoints = typeof text === 'string' ? Array.from(text, (ch) => ch.codePointAt(0)!) : text;
  const quote = quoteFor(codePoints.includes(39), codePoints.includes(34));
  let out = quote;
  for (const cp of codePoints) {
    const ch = String.fromCodePoint(cp);
    if (ch === quote || cp === 92) out += `\\${ch}`;
    else if (cp === 9) out += '\\t';
    else if (cp === 10) out += '\\n';
    else if (cp === 13) out += '\\r';
    else if (cp < 32 || cp === 127) out += `\\x${hex(cp, 2)}`;
    else if (cp < 127 || !NON_PRINTABLE.test(ch)) out += ch;
    else if (cp <= 0xff) out += `\\x${hex(cp, 2)}`;
    else if (cp <= 0xffff) out += `\\u${hex(cp, 4)}`;
    else out += `\\U${hex(cp, 8)}`;
  }
  return out + quote;
}

/** `repr(bytes)` of a bytes value given as one character per byte. */
export function pyBytesRepr(value: string): string {
  const quote = quoteFor(value.includes("'"), value.includes('"'));
  let out = `b${quote}`;
  for (const ch of value) {
    const code = ch.charCodeAt(0);
    if (ch === quote || code === 92) out += `\\${ch}`;
    else if (code === 9) out += '\\t';
    else if (code === 10) out += '\\n';
    else if (code === 13) out += '\\r';
    else if (code < 32 || code >= 127) out += `\\x${hex(code, 2)}`;
    else out += ch;
  }
  return out + quote;
}
