// Pure port of CPython's textwrap.shorten, the truncation Odoo applies to
// survey user input line display names (survey_user_input.py:765:
// textwrap.shorten(value_text_box, width=50, placeholder=" [...]")).
// Source: CPython Lib/textwrap.py, verified against python3.12.13 (Odoo 20
// requires Python >= 3.12). Only the max_lines=1 path used by shorten is
// ported; the placeholder defaults to ' [...]' as in CPython. This mirrors the
// private port in packages/addon-mail/lib/textwrap.ts, duplicated because
// package internals are not importable (packages/README.md).

// TextWrapper.wordsep_re (textwrap.py): whitespace runs, em-dashes between
// words, and words split after hyphenation points. \w is ASCII in JS while
// Python's is Unicode-aware; only hyphen/em-dash splitting near non-ASCII
// letters can differ (recorded in docs/diff/mail-message.md).
const WORDSEP_REGEX =
  /(?:[ \t\n\r\v\f]+|(?<=[\w!"'&.,?])-{2,}(?=\w)|[^ \t\n\r\v\f]+?(?:-(?:(?<=[^\d\W]{2}-)|(?<=[^\d\W]-[^\d\W]-))(?=[^\d\W]-?[^\d\W])|(?=[ \t\n\r\v\f]|$)|(?<=[\w!"'&.,?])(?=-{2,}\w)))/g;

function collapseWhitespace(text: string): string {
  return text
    .split(/\s+/)
    .filter((part) => part !== '')
    .join(' ');
}

// TextWrapper._wrap_chunks for max_lines=1: fill one line, then either keep it
// whole (nothing meaningful follows) or trim whole chunks until the
// placeholder fits.
function wrapMaxLinesOne(text: string, width: number, placeholder: string): string[] {
  if (width <= 0) {
    throw new Error('invalid width ' + width + ' (must be > 0)');
  }
  const chunks = (text.match(WORDSEP_REGEX) ?? []).reverse();
  const lines: string[] = [];
  while (chunks.length > 0) {
    const currentLine: string[] = [];
    let currentLength = 0;
    if (chunks[chunks.length - 1].trim() === '' && lines.length > 0) {
      chunks.pop();
    }
    while (chunks.length > 0) {
      const length = chunks[chunks.length - 1].length;
      if (currentLength + length <= width) {
        currentLine.push(chunks.pop() as string);
        currentLength += length;
      } else {
        break;
      }
    }
    if (chunks.length > 0 && chunks[chunks.length - 1].length > width) {
      // TextWrapper._handle_long_word with break_long_words/break_on_hyphens.
      const spaceLeft = width < 1 ? 1 : width - currentLength;
      const chunk = chunks[chunks.length - 1];
      let end = spaceLeft;
      if (chunk.length > spaceLeft) {
        const hyphen = chunk.lastIndexOf('-', spaceLeft - 1);
        if (hyphen > 0 && [...chunk.slice(0, hyphen)].some((char) => char !== '-')) {
          end = hyphen + 1;
        }
      }
      currentLine.push(chunk.slice(0, end));
      chunks[chunks.length - 1] = chunk.slice(end);
      currentLength = currentLine.reduce((total, part) => total + part.length, 0);
    }
    if (currentLine.length > 0 && currentLine[currentLine.length - 1].trim() === '') {
      currentLength -= currentLine[currentLine.length - 1].length;
      currentLine.pop();
    }
    if (currentLine.length === 0) {
      continue;
    }
    const onlyTrailingWhitespace = chunks.length === 1 && chunks[0].trim() === '';
    if ((chunks.length === 0 || onlyTrailingWhitespace) && currentLength <= width) {
      lines.push(currentLine.join(''));
    } else {
      let placed = false;
      while (currentLine.length > 0) {
        const last = currentLine[currentLine.length - 1];
        if (last.trim() !== '' && currentLength + placeholder.length <= width) {
          currentLine.push(placeholder);
          lines.push(currentLine.join(''));
          placed = true;
          break;
        }
        currentLength -= last.length;
        currentLine.pop();
      }
      if (!placed) {
        if (lines.length > 0) {
          const previous = lines[lines.length - 1].trimEnd();
          if (previous.length + placeholder.length <= width) {
            lines[lines.length - 1] = previous + placeholder;
            break;
          }
        }
        lines.push(placeholder.trimStart());
      }
    }
    break;
  }
  return lines;
}

/**
 * textwrap.shorten(text, width, placeholder): whitespace is collapsed first;
 * text that fits is returned as is, otherwise whole chunks are kept and the
 * placeholder is appended.
 */
export function shorten(text: string, width: number, placeholder = ' [...]'): string {
  return wrapMaxLinesOne(collapseWhitespace(text), width, placeholder).join('\n');
}
