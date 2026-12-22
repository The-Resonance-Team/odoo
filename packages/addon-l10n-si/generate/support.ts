// Shared parsing helpers for the one-off l10n_si bundle generators.
//
// The CSV helpers mirror account.chart.template._parse_csv
// (odoo-old/addons/account/models/chart_template.py:1346-1400): char values
// are stripped, booleans/ints/floats are evaluated, '@' translation columns
// keep their raw text and '/' columns build one2many command rows.
// The XML reader is a minimal well-formed-XML tokenizer for the Odoo data
// files under l10n_si/data (no CDATA, no DTD, no namespaces).

/** Minimal RFC4180 CSV parser (quote-aware). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let i = 0;
  const n = text.length;
  while (i < n) {
    const c = text[i] as string;
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      field += c;
      i += 1;
      continue;
    }
    if (c === '"') {
      inQuotes = true;
      i += 1;
      continue;
    }
    if (c === ',') {
      row.push(field);
      field = '';
      i += 1;
      continue;
    }
    if (c === '\r') {
      i += 1;
      continue;
    }
    if (c === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i += 1;
      continue;
    }
    field += c;
    i += 1;
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

export function toObjects(rows: string[][]): Record<string, string>[] {
  const header = rows[0] as string[];
  return rows.slice(1).map((r) => {
    const o: Record<string, string> = {};
    header.forEach((h, idx) => {
      o[h] = r[idx] ?? '';
    });
    return o;
  });
}

export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

/** A translatable value: en_US source text plus the Slovenian translation when present. */
export function translated(base: string, slovenian: string): { en_US: string; sl?: string } {
  const value: { en_US: string; sl?: string } = { en_US: base };
  if (slovenian) value.sl = slovenian;
  return value;
}

export function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}

export interface XmlNode {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly XmlNode[];
  readonly text: string;
}

interface MutableXmlNode {
  tag: string;
  attrs: Record<string, string>;
  children: MutableXmlNode[];
  text: string;
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decodeEntities(value: string): string {
  return value.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, body: string) => {
    if (body.startsWith('#x') || body.startsWith('#X')) {
      return String.fromCodePoint(Number.parseInt(body.slice(2), 16));
    }
    if (body.startsWith('#')) return String.fromCodePoint(Number.parseInt(body.slice(1), 10));
    return ENTITIES[body] ?? whole;
  });
}

function findTagEnd(source: string, start: number): number {
  let quote: string | null = null;
  for (let i = start + 1; i < source.length; i += 1) {
    const c = source[i];
    if (quote) {
      if (c === quote) quote = null;
    } else if (c === '"' || c === "'") {
      quote = c;
    } else if (c === '>') {
      return i;
    }
  }
  throw new Error('unterminated XML tag');
}

function parseAttrs(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([\w:-]+)\s*=\s*("([^"]*)"|'([^']*)')/g;
  for (let m = re.exec(source); m; m = re.exec(source)) {
    attrs[m[1] as string] = decodeEntities(m[3] ?? m[4] ?? '');
  }
  return attrs;
}

/** Parse a well-formed XML document into a tree rooted at a synthetic root node. */
export function parseXml(source: string): XmlNode {
  const root: MutableXmlNode = { tag: '#root', attrs: {}, children: [], text: '' };
  const stack: MutableXmlNode[] = [root];
  let i = 0;
  const appendText = (text: string): void => {
    if (text) (stack[stack.length - 1] as MutableXmlNode).text += decodeEntities(text);
  };
  while (i < source.length) {
    const lt = source.indexOf('<', i);
    if (lt === -1) {
      appendText(source.slice(i));
      break;
    }
    appendText(source.slice(i, lt));
    if (source.startsWith('<!--', lt)) {
      i = source.indexOf('-->', lt) + 3;
      continue;
    }
    if (source.startsWith('<?', lt)) {
      i = source.indexOf('?>', lt) + 2;
      continue;
    }
    if (source.startsWith('<!', lt)) {
      i = source.indexOf('>', lt) + 1;
      continue;
    }
    const gt = findTagEnd(source, lt);
    const raw = source.slice(lt + 1, gt);
    if (raw.startsWith('/')) {
      stack.pop();
    } else {
      const selfClosing = raw.endsWith('/');
      const body = selfClosing ? raw.slice(0, -1) : raw;
      const match = /^([^\s]+)([\s\S]*)$/.exec(body);
      if (!match) throw new Error(`bad XML tag: ${raw}`);
      const node: MutableXmlNode = {
        tag: match[1] as string,
        attrs: parseAttrs(match[2] as string),
        children: [],
        text: '',
      };
      (stack[stack.length - 1] as MutableXmlNode).children.push(node);
      if (!selfClosing) stack.push(node);
    }
    i = gt + 1;
  }
  if (stack.length !== 1) throw new Error('unbalanced XML document');
  return root;
}
