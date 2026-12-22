/**
 * Small readers for the pinned Odoo 20 source files: Odoo's template CSVs are
 * RFC 4180, and its data XML is a plain element tree of <record> and <field>.
 * Kept generic; the Odoo semantics live in bundle.ts and report.ts.
 */

/** Parse RFC 4180 CSV text into rows of fields. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        quoted = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch !== '\r') {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((fields) => fields.some((value) => value !== ''));
}

/** Name the header row and return one object per data row. */
export function toObjects(rows: string[][]): Record<string, string>[] {
  const [header, ...data] = rows;
  if (!header) return [];
  return data.map((fields) => {
    const record: Record<string, string> = {};
    header.forEach((key, index) => {
      record[key] = fields[index] ?? '';
    });
    return record;
  });
}

export interface XmlNode {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  /** Text directly inside this element (not its descendants). */
  readonly text: string;
  readonly children: readonly XmlNode[];
}

interface MutableXmlNode {
  tag: string;
  attrs: Record<string, string>;
  text: string;
  children: MutableXmlNode[];
}

const decodeEntities = (value: string): string =>
  value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');

/** Parse an Odoo data XML file into its single root element. */
export function parseOdooXml(text: string): XmlNode {
  const root: MutableXmlNode = { tag: '#root', attrs: {}, text: '', children: [] };
  const stack: MutableXmlNode[] = [root];
  const tagRe = /<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[\w.:-]+="[^"]*")*)\s*(\/?)>/g;
  let last = 0;
  for (let match = tagRe.exec(text); match; match = tagRe.exec(text)) {
    const before = text.slice(last, match.index);
    if (before.trim()) stack[stack.length - 1].text += decodeEntities(before);
    last = tagRe.lastIndex;
    const [, closing, tag, attrText, selfClosing] = match;
    if (closing) {
      stack.pop();
      continue;
    }
    const node: MutableXmlNode = { tag, attrs: parseAttrs(attrText), text: '', children: [] };
    stack[stack.length - 1].children.push(node);
    if (!selfClosing) stack.push(node);
  }
  const document = root.children[0];
  if (!document) throw new Error('empty XML document');
  return document;
}

function parseAttrs(text: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRe = /([\w.:-]+)="([^"]*)"/g;
  for (let match = attrRe.exec(text); match; match = attrRe.exec(text)) {
    attrs[match[1]] = decodeEntities(match[2]);
  }
  return attrs;
}
