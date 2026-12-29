// Pure/structural ports of populate blueprint XML helpers.
// Source: odoo-old/addons/populate/utils/xml.py (pinned 67611077d3ee).
// Odoo uses lxml.etree; this module ports the blueprint-specific decisions
// (ensure_root wrapping, parse to operation blocks, import expansion, and
// namespace reference rewriting) over a minimal XML node representation.
// XPath-based template inheritance (apply_inheritance_specs/apply_inheritance)
// is delegated to Odoo in source and is not reimplemented here.

export interface XmlNode {
  readonly tag: string;
  readonly attrs: Record<string, string>;
  readonly children: XmlNode[];
  readonly text: string;
}

export interface BlueprintBlock {
  readonly operation: 'create' | 'write' | 'function';
  readonly model: string;
  readonly fields: Record<string, Record<string, unknown>>;
  readonly values: Record<string, Record<string, unknown>>;
  readonly args?: Record<string, Record<string, unknown>>;
  readonly name?: string;
  readonly count?: number;
  readonly scale?: boolean;
  readonly batched?: boolean;
  readonly id?: string;
  readonly ref?: string;
  readonly domain?: string;
  readonly parallel?: boolean;
  readonly context?: Record<string, unknown>;
}

/**
 * Wrap XML snippets in the `<data>` root expected by blueprint parsing
 * (xml.py:16-40). This is a string-level port of the same structural decision.
 */
export function ensureRoot(xml: string): string {
  const trimmed = xml.trim();
  if (!trimmed) {
    return '<data/>';
  }
  // If it already has a <data ...> root, keep as-is.
  if (/^<data(\s|>|\/>)/.test(trimmed) && /<\/data>\s*$|^<data[^>]*\/>\s*$/.test(trimmed)) {
    return trimmed;
  }
  // Multiple top-level elements or a single non-data root: wrap.
  // Detect multiple roots by seeing if there is content after the first top-level element closes.
  if (hasMultipleRoots(trimmed)) {
    return `<data>${trimmed}</data>`;
  }
  // Single non-data root.
  return `<data>${trimmed}</data>`;
}

function hasMultipleRoots(xml: string): boolean {
  // Minimal heuristic: more than one top-level element start.
  const tags = xml.match(/<([A-Za-z_][\w.-]*)(\s|\/?>)/g);
  if (!tags) return false;
  // If the string parses as one balanced root in our simple scanner, it's single.
  try {
    const nodes = parseXmlNodes(xml);
    return nodes.filter((n) => n.tag !== '#comment').length > 1;
  } catch {
    // Fall back: wrap (same as Odoo catching "Extra content at the end of the document").
    return true;
  }
}

function decodeEntities(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function parseAttrs(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw))) {
    attrs[m[1]] = decodeEntities(m[2] ?? m[3] ?? '');
  }
  return attrs;
}

/** Minimal XML parser for blueprint-shaped XML (elements, attrs, comments). */
export function parseXmlNodes(xml: string): XmlNode[] {
  const root: XmlNode = { tag: '#root', attrs: {}, children: [], text: '' };
  const stack: XmlNode[] = [root];
  let i = 0;
  while (i < xml.length) {
    const lt = xml.indexOf('<', i);
    if (lt === -1) break;
    i = lt;
    if (xml.startsWith('<!--', i)) {
      const end = xml.indexOf('-->', i + 4);
      i = end === -1 ? xml.length : end + 3;
      continue;
    }
    if (xml.startsWith('<?', i) || xml.startsWith('<!', i)) {
      const end = xml.indexOf('>', i + 2);
      i = end === -1 ? xml.length : end + 1;
      continue;
    }
    if (xml.startsWith('</', i)) {
      const end = xml.indexOf('>', i + 2);
      const name = xml.slice(i + 2, end === -1 ? xml.length : end).trim();
      // pop until matching
      for (let s = stack.length - 1; s > 0; s--) {
        if (stack[s].tag === name) {
          stack.splice(s);
          break;
        }
      }
      i = end === -1 ? xml.length : end + 1;
      continue;
    }
    const end = xml.indexOf('>', i + 1);
    if (end === -1) break;
    const selfClose = xml[end - 1] === '/';
    const inner = xml.slice(i + 1, selfClose ? end - 1 : end).trim();
    const space = inner.search(/\s/);
    const tag = space === -1 ? inner : inner.slice(0, space);
    const attrStr = space === -1 ? '' : inner.slice(space + 1);
    const node: XmlNode = { tag, attrs: parseAttrs(attrStr), children: [], text: '' };
    stack[stack.length - 1].children.push(node);
    if (!selfClose) {
      stack.push(node);
    }
    i = end + 1;
  }
  return root.children;
}
