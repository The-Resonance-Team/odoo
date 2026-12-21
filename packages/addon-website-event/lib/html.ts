// Odoo's website text extraction, used by the event JSON-LD description.
// Source: odoo-old/addons/website/tools.py (pinned 67611077d3ee)
//   text_from_html :70-95
// Odoo parses with lxml in recover mode and joins the text nodes. The port
// strips tags with a scanner over well-formed fragments; the ledger records
// the malformed-markup difference.

/** html.unescape for the entities a rich-text description produces. */
function unescapeHtml(value: string): string {
  return value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity: string) => {
    const lower = entity.toLowerCase();
    if (lower.startsWith('#x')) {
      const code = Number.parseInt(lower.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    if (lower.startsWith('#')) {
      const code = Number.parseInt(lower.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    const named: Record<string, string> = {
      amp: '&',
      lt: '<',
      gt: '>',
      quot: '"',
      apos: "'",
      nbsp: '\u00a0',
    };
    return named[lower] ?? match;
  });
}

/** Remove the technical elements Odoo filters out before reading the text. */
function stripTechnicalElements(fragment: string): string {
  let result = fragment
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, '')
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg\s*>/gi, '');
  result = result.replace(
    /<([a-zA-Z][\w:-]*)\b[^>]*class\s*=\s*["'][^"']*\bcss_non_editable_mode_hidden\b[^"']*["'][^>]*>[\s\S]*?<\/\1\s*>/gi,
    '',
  );
  return result;
}

/**
 * `text_from_html(html_fragment, collapse_whitespace)` (tools.py:70-95): the
 * non-tag text of the fragment, text nodes joined with a space and optionally
 * whitespace-collapsed.
 */
export function textFromHtml(htmlFragment: string, collapseWhitespace = false): string {
  const stripped = stripTechnicalElements(htmlFragment).replace(/<!--[\s\S]*?-->/g, '');
  const texts: string[] = [];
  const pattern = />([^<]+)</g;
  // A leading text node (no opening tag) and the last one after the final tag.
  const padded = '>' + stripped + '<';
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(padded)) !== null) {
    if (match[1]) texts.push(unescapeHtml(match[1]));
  }
  let content = texts.join(' ');
  if (collapseWhitespace) {
    content = content.replace(/\s+/g, ' ').trim();
  }
  return content;
}
