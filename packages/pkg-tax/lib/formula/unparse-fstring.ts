// `visit_JoinedStr`, `_write_fstring_inner` and `visit_FormattedValue` of CPython 3.12 `ast.unparse`.
import type { Expr, FormattedValue, JoinedStr } from './ast';
import { P, MULTI_QUOTES, SINGLE_AND_MULTI_QUOTES, next, strLiteralHelper } from './unparse-ops';
import { pyStrRepr } from './py-repr';

type Unparse = (node: Expr, precedence: number) => string;

const doubleBraces = (text: string): string => text.replaceAll('{', '{{').replaceAll('}', '}}');
const textOf = (codePoints: readonly number[]): string =>
  codePoints.map((cp) => String.fromCodePoint(cp)).join('');

function inner(
  node: JoinedStr | FormattedValue | JoinedStr['values'][number],
  isFormatSpec: boolean,
  unparse: Unparse,
): string {
  if (node.type === 'JoinedStr')
    return node.values.map((value) => inner(value, isFormatSpec, unparse)).join('');
  if (node.type === 'FormattedValue') return formattedValue(node, unparse);
  let value = doubleBraces(textOf(node.value.type === 'str' ? node.value.codePoints : []));
  if (isFormatSpec) {
    value = value
      .replaceAll('\\', '\\\\')
      .replaceAll("'", "\\'")
      .replaceAll('"', '\\"')
      .replaceAll('\n', '\\n');
  }
  return value;
}

export function formattedValue(node: FormattedValue, unparse: Unparse): string {
  const expr = unparse(node.value, next(P.TEST));
  let out = `{${expr.startsWith('{') ? ' ' : ''}${expr}`;
  if (node.conversion !== -1) out += `!${String.fromCharCode(node.conversion)}`;
  if (node.format_spec) out += `:${inner(node.format_spec, true, unparse)}`;
  return `${out}}`;
}

interface Part {
  text: string;
  /** The code points of a constant part (braces doubled), null for a replacement field. */
  constant: number[] | null;
}

export function joinedStr(node: JoinedStr, unparse: Unparse): string {
  const parts: Part[] = node.values.map((value) => {
    if (value.type === 'FormattedValue')
      return { text: formattedValue(value, unparse), constant: null };
    const codePoints = value.value.type === 'str' ? value.value.codePoints : [];
    // Work on code points: two lone surrogates in a row are two characters in Python, not one pair.
    return {
      text: '',
      constant: codePoints.flatMap((cp) => (cp === 123 || cp === 125 ? [cp, cp] : [cp])),
    };
  });
  let quoteTypes = [...SINGLE_AND_MULTI_QUOTES];
  const pieces: string[] = [];
  let fallback = false;
  for (const part of parts) {
    if (part.constant) {
      const [value, possible] = strLiteralHelper(part.constant, quoteTypes);
      if (possible.every((q) => !quoteTypes.includes(q))) {
        fallback = true;
        break;
      }
      quoteTypes = possible;
      pieces.push(value);
    } else {
      if (part.text.includes('\n')) quoteTypes = quoteTypes.filter((q) => MULTI_QUOTES.includes(q));
      const fitting = quoteTypes.filter((q) => !part.text.includes(q));
      if (fitting.length > 0) quoteTypes = fitting;
      pieces.push(part.text);
    }
  }
  if (fallback) {
    quoteTypes = ["'''"];
    pieces.length = 0;
    for (const part of parts) {
      if (part.constant) pieces.push(pyStrRepr([34, ...part.constant]).slice(2, -1));
      else pieces.push(part.text);
    }
  }
  return `f${quoteTypes[0]}${pieces.join('')}${quoteTypes[0]}`;
}
