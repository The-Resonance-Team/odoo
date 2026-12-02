// Adjacent string tokens to one `Constant` (str or bytes) or `JoinedStr`, like CPython's
// `_PyPegen_concatenate_strings`: decoded text of neighbouring literals is merged, f-string fields
// become `FormattedValue` nodes, and bytes cannot be mixed with str.
import type { Constant, Expr, FormattedValue, JoinedStr } from './ast';
import { syntaxError } from './errors';
import type { FStringPart, StringToken } from './lex-string';
import { decodeBytes, decodeStr } from './string-decode';

type Item = Constant | FormattedValue;

const CONVERSION: Record<string, number> = { a: 97, r: 114, s: 115 };

function codePointsOf(text: string): number[] {
  return Array.from(text, (ch) => ch.codePointAt(0)!);
}

function strConstant(codePoints: readonly number[], kind: 'u' | null = null): Constant {
  const value = codePoints.map((cp) => String.fromCodePoint(cp)).join('');
  return { type: 'Constant', value: { type: 'str', value, codePoints }, kind };
}

class JoinedBuilder {
  readonly items: Item[] = [];
  /**
   * `Constant.kind` of the text run in progress: 'u' when the string token that started the run has a
   * `u` prefix, even if it is empty (CPython 3.12). Undefined between a field and the next token.
   */
  private runKind: 'u' | null | undefined;

  startToken(token: StringToken): void {
    this.runKind ??= token.parts === null && token.unicodePrefix ? 'u' : null;
  }

  addText(codePoints: readonly number[]): void {
    if (codePoints.length === 0) return;
    const last = this.items.at(-1);
    if (last?.type === 'Constant' && last.value.type === 'str') {
      this.items[this.items.length - 1] = strConstant(
        [...last.value.codePoints, ...codePoints],
        last.kind,
      );
    } else {
      this.items.push(strConstant(codePoints, this.runKind ?? null));
    }
  }

  addParts(parts: readonly FStringPart[], raw: boolean, parseField: (text: string) => Expr): void {
    for (const part of parts) {
      if (part.type === 'literal') {
        this.addText(raw ? codePointsOf(part.text) : decodeStr(part.text));
        continue;
      }
      if (part.debugText !== null) {
        // The text of `x=` is decoded like a literal of the f-string (CPython 3.12), `\n` included.
        this.addText(raw ? codePointsOf(part.debugText) : decodeStr(part.debugText));
      }
      // CPython 3.12 decodes the escapes of a format spec even in a raw f-string.
      const spec = part.spec === null ? null : this.spec(part.spec, parseField);
      const conversion =
        part.conversion !== null
          ? CONVERSION[part.conversion]!
          : part.debugText !== null && spec === null
            ? CONVERSION.r!
            : -1;
      this.items.push({
        type: 'FormattedValue',
        value: parseField(part.expression),
        conversion,
        format_spec: spec,
      });
      this.runKind = undefined;
    }
  }

  private spec(parts: readonly FStringPart[], parseField: (text: string) => Expr): JoinedStr {
    const inner = new JoinedBuilder();
    inner.addParts(parts, false, parseField);
    return { type: 'JoinedStr', values: inner.items };
  }
}

/** `parseField` parses the text of a replacement field (`star_expressions` or `yield_expr`). */
export function concatenateStrings(
  tokens: readonly StringToken[],
  parseField: (text: string) => Expr,
): Constant | JoinedStr {
  const bytesCount = tokens.filter((token) => token.bytes).length;
  if (bytesCount !== 0 && bytesCount !== tokens.length) {
    syntaxError('cannot mix bytes and nonbytes literals');
  }
  if (bytesCount > 0) {
    const value = tokens.map((token) =>
      token.raw ? asBytes(token.body) : decodeBytes(token.body),
    );
    return { type: 'Constant', value: { type: 'bytes', value: value.join('') }, kind: null };
  }
  const kind = tokens[0]!.unicodePrefix ? 'u' : null;
  if (tokens.every((token) => token.parts === null)) {
    const codePoints = tokens.flatMap((token) =>
      token.raw ? codePointsOf(token.body) : decodeStr(token.body),
    );
    return strConstant(codePoints, kind);
  }
  const builder = new JoinedBuilder();
  for (const token of tokens) {
    builder.startToken(token);
    if (token.parts === null) {
      builder.addText(token.raw ? codePointsOf(token.body) : decodeStr(token.body));
    } else {
      builder.addParts(token.parts, token.raw, parseField);
    }
  }
  return { type: 'JoinedStr', values: builder.items };
}

/** Raw bytes literal: the body as is, which must be ASCII. */
function asBytes(body: string): string {
  if (/[\u0080-\uffff]/.test(body)) syntaxError('bytes can only contain ASCII literal characters');
  return body;
}
