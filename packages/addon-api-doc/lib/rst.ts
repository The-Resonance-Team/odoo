// reStructuredText handling for the api_doc port.
//
// Odoo 20 parses docstrings with docutils. The rewrite keeps the part that
// api_doc itself relies on -- the field lists that carry :param:/:type:/
// :returns:/:rtype:/:raises: metadata -- and renders HTML for the small
// reStructuredText subset the addon's docstrings use (paragraphs, simple
// bullet lists, inline literals, emphasis). Full docutils is a Gap, see
// docs/diff/api_doc.md.

export interface RstField {
  /** Normalized field kind, e.g. "param" or "raises". */
  kind: string;
  /** Everything after the kind in the marker, e.g. "int a". */
  name: string;
  /** Dedented field body, still reStructuredText. */
  body: string;
}

export interface ParsedDocstring {
  /** Everything outside field lists, still reStructuredText. */
  prose: string;
  fields: RstField[];
}

const FIELD_MARKER = /^:([^:\n]+):(?:[ \t]+(.*))?$/;
const BULLET = /^[*+-][ \t]+(.*)$/;

/**
 * Split a docstring into its prose and its field lists, keeping each field
 * body dedented. Mirrors docutils for the field lists Odoo docstrings use:
 * a field starts with ":kind name:" at column zero and its body continues on
 * indented lines.
 */
export function parseDocstring(docstring: string): ParsedDocstring {
  const lines = docstring.replace(/\r\n?/g, '\n').split('\n');
  const prose: string[] = [];
  const fields: RstField[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    const marker = FIELD_MARKER.exec(line);
    if (!marker) {
      prose.push(line);
      index += 1;
      continue;
    }
    const rawName = marker[1];
    const space = rawName.indexOf(' ');
    const kind = space === -1 ? rawName : rawName.slice(0, space);
    const name = space === -1 ? '' : rawName.slice(space + 1);
    const bodyLines: string[] = [];
    const hasInlineBody = marker[2] !== undefined;
    if (hasInlineBody) {
      bodyLines.push(marker[2]);
    }
    index += 1;
    while (index < lines.length) {
      const next = lines[index];
      if (FIELD_MARKER.test(next)) {
        break;
      }
      if (next.trim() === '') {
        bodyLines.push('');
        index += 1;
        continue;
      }
      if (/^[ \t]/.test(next)) {
        bodyLines.push(next);
        index += 1;
        continue;
      }
      break;
    }
    while (bodyLines.length > 0 && bodyLines[bodyLines.length - 1].trim() === '') {
      bodyLines.pop();
    }
    fields.push({ kind, name, body: dedentBody(bodyLines, hasInlineBody).join('\n').trimEnd() });
  }
  return { prose: prose.join('\n').trim(), fields };
}

function dedentBody(lines: readonly string[], hasInlineBody: boolean): string[] {
  if (lines.length === 0) {
    return [];
  }
  // The text after the marker is already at the body's indentation; only the
  // continuation lines carry the block indentation to strip.
  if (hasInlineBody) {
    const margin = minimumIndent(lines.slice(1));
    return [lines[0], ...lines.slice(1).map((line) => line.slice(margin))];
  }
  const margin = minimumIndent(lines);
  return lines.map((line) => line.slice(margin));
}

function minimumIndent(lines: readonly string[]): number {
  const indents = lines
    .filter((line) => line.trim() !== '')
    .map((line) => /^[ \t]*/.exec(line)?.[0].length ?? 0);
  return indents.length > 0 ? Math.min(...indents) : 0;
}

/** Render reStructuredText as a docutils-like document div. */
export function renderRstDocument(rst: string): string {
  const body = renderRstFragment(rst);
  return body === '' ? '<div class="document"></div>' : `<div class="document">\n${body}\n</div>`;
}

/** Render reStructuredText blocks without the enclosing document div. */
export function renderRstFragment(rst: string): string {
  return renderBlocks(rst).join('\n');
}

/**
 * Plain text of the first rendered block, as docutils' `astext()` gives it
 * for a field body's first child. Used for :type:/:rtype: values.
 */
export function firstChildText(rst: string): string {
  const firstLine = rst.split('\n').find((line) => line.trim() !== '') ?? '';
  return firstLine.replaceAll('``', '').replaceAll('**', '').replaceAll('*', '').trim();
}

function renderBlocks(rst: string): string[] {
  const lines = rst.split('\n');
  const blocks: string[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    if (line.trim() === '') {
      index += 1;
      continue;
    }
    if (BULLET.test(line)) {
      const items: string[] = [];
      let item: string[] | null = null;
      while (index < lines.length) {
        const current = lines[index];
        const bullet = BULLET.exec(current);
        if (bullet) {
          if (item) {
            items.push(item.join('\n'));
          }
          item = [bullet[1]];
          index += 1;
        } else if (current.trim() === '') {
          let next = index + 1;
          while (next < lines.length && lines[next].trim() === '') {
            next += 1;
          }
          index = next;
          if (next < lines.length && (BULLET.test(lines[next]) || /^[ \t]/.test(lines[next]))) {
            continue;
          }
          break;
        } else if (/^[ \t]/.test(current) && item) {
          item.push(current.trim());
          index += 1;
        } else {
          break;
        }
      }
      if (item) {
        items.push(item.join('\n'));
      }
      blocks.push(
        `<ul class="simple">\n${items.map((text) => `<li>${renderInline(text)}</li>`).join('\n')}\n</ul>`,
      );
      continue;
    }
    const paragraph: string[] = [];
    while (index < lines.length && lines[index].trim() !== '' && !BULLET.test(lines[index])) {
      paragraph.push(lines[index]);
      index += 1;
    }
    blocks.push(`<p>${renderInline(paragraph.join('\n'))}</p>`);
  }
  return blocks;
}

function renderInline(text: string): string {
  return escapeHtml(text)
    .replace(/``(.+?)``/g, '<tt class="docutils literal">$1</tt>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
}

function escapeHtml(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}
