// Pure port of the HTML history unified diff helpers.
// Source: odoo-old/addons/html_editor/models/diff_utils.py:318-348.
// Odoo indents with BeautifulSoup prettify; indentHtml is a pure equivalent
// that keeps one tag per line and one space per depth.

import { OPERATION_SEPARATOR } from './diff-patch';
import { getGroupedOpcodes, getOpcodes } from './sequence-matcher';

/**
 * Indent HTML one tag per line, one space per depth. Pure string in, string
 * out; no BeautifulSoup dependency.
 */
export function indentHtml(content: string): string {
  const document = `<document>${content}</document>`;
  const voidTags = new Set([
    'area',
    'base',
    'br',
    'col',
    'embed',
    'hr',
    'img',
    'input',
    'keygen',
    'link',
    'meta',
    'param',
    'source',
    'track',
    'wbr',
  ]);
  const tokens = document.match(/<[^>]+>|[^<]+/g) ?? [];
  const lines: string[] = [];
  let depth = 0;
  for (const token of tokens) {
    if (token.startsWith('</')) {
      depth -= 1;
      lines.push(' '.repeat(Math.max(depth, 0)) + token);
    } else if (token.startsWith('<')) {
      lines.push(' '.repeat(depth) + token);
      const tagName = (/^<([a-zA-Z0-9:-]+)/.exec(token)?.[1] ?? '').toLowerCase();
      if (!token.endsWith('/>') && !voidTags.has(tagName)) {
        depth += 1;
      }
    } else {
      const text = token.trim();
      if (text) {
        lines.push(' '.repeat(depth) + text);
      }
    }
  }
  return lines.join('\n') + '\n';
}

function formatRangeUnified(start: number, stop: number): string {
  let beginning = start + 1;
  const length = stop - start;
  if (length === 1) {
    return String(beginning);
  }
  if (!length) {
    beginning -= 1;
  }
  return `${beginning},${length}`;
}

export function unifiedDiff(
  a: readonly string[],
  b: readonly string[],
  fromfile: string,
  tofile: string,
  n = 3,
  lineterm = '\n',
): string[] {
  const result: string[] = [];
  let started = false;
  for (const group of getGroupedOpcodes(getOpcodes(a, b), n)) {
    if (!started) {
      started = true;
      result.push(`--- ${fromfile}${lineterm}`);
      result.push(`+++ ${tofile}${lineterm}`);
    }
    const first = group[0];
    const last = group[group.length - 1];
    result.push(
      `@@ -${formatRangeUnified(first[1], last[2])} +${formatRangeUnified(
        first[3],
        last[4],
      )} @@${lineterm}`,
    );
    for (const [tag, i1, i2, j1, j2] of group) {
      if (tag === 'equal') {
        for (const line of a.slice(i1, i2)) {
          result.push(' ' + line);
        }
        continue;
      }
      if (tag === 'replace' || tag === 'delete') {
        for (const line of a.slice(i1, i2)) {
          result.push('-' + line);
        }
      }
      if (tag === 'replace' || tag === 'insert') {
        for (const line of b.slice(j1, j2)) {
          result.push('+' + line);
        }
      }
    }
  }
  return result;
}

/** Generate a unified diff between two contents. */
export function generateUnifiedDiff(newContent: string, oldContent: string): string {
  const newLines = indentHtml(newContent).split(OPERATION_SEPARATOR);
  const oldLines = indentHtml(oldContent).split(OPERATION_SEPARATOR);
  return unifiedDiff(oldLines, newLines, 'old', 'new').join(OPERATION_SEPARATOR);
}
