// Small text and number helpers shared by the survey ports.
// shorten is CPython's textwrap.shorten, used by survey_question.py:911-916
// (verified against python3.12.13, the minimum Odoo 20 supports).

/** Collapse every whitespace run to one space, as textwrap.shorten does. */
function collapseWhitespace(text: string): string {
  return text
    .split(/\s+/)
    .filter((part) => part !== '')
    .join(' ');
}

/**
 * textwrap.shorten(text, width, placeholder): whitespace is collapsed first;
 * text that fits is returned as is, otherwise whole words are kept while the
 * placeholder still fits. The mail package has the same helper privately;
 * the entry-point boundary forbids importing it from there.
 */
export function shorten(text: string, width: number, placeholder = ' [...]'): string {
  const collapsed = collapseWhitespace(text);
  if (collapsed.length <= width) {
    return collapsed;
  }
  if (width <= placeholder.length) {
    return placeholder.slice(0, width);
  }
  const words = collapsed.split(' ');
  const kept: string[] = [];
  let length = 0;
  for (const word of words) {
    const extra = kept.length === 0 ? word.length : word.length + 1;
    if (length + extra > width - placeholder.length) {
      break;
    }
    kept.push(word);
    length += extra;
  }
  return kept.join(' ') + placeholder;
}

/**
 * Python's round(value, digits) (half to even). `Math.round` rounds half up,
 * so an exact .5 is resolved to the even neighbour here. Binary floating
 * point representation can still differ from CPython in edge cases; that is
 * recorded in docs/diff/survey-core.md.
 */
export function roundHalfEven(value: number, digits: number): number {
  const factor = 10 ** digits;
  const scaled = value * factor;
  const floor = Math.floor(scaled);
  const fraction = scaled - floor;
  if (Math.abs(fraction - 0.5) < Number.EPSILON * Math.max(1, Math.abs(scaled))) {
    return (floor % 2 === 0 ? floor : floor + 1) / factor;
  }
  return Math.round(scaled) / factor;
}
