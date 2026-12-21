/**
 * Minimal Odoo XML record walker for the l10n_mu_account data file.
 *
 * Mirrors the record creation order of odoo/tools/convert.py: a <record> tag
 * creates one row, and records nested inside a one2many <field> are created
 * after their parent, in document order. The shared auto_sequence counter
 * (convert.py:628, :662-666) gives each created record sequence 10, 20, ...
 * because every model here has a sequence field and the document root sets
 * auto_sequence="1".
 */
export interface XmlRecord {
  readonly xmlid: string;
  readonly model: string;
  /** Effective stored sequence: 10 * (document position + 1). */
  readonly sequence: number;
  readonly parentXmlid: string | null;
  /** One2many field of the parent this record was nested in. */
  readonly parentField: string | null;
  /** Scalar field values as Odoo's _eval_xml returns them (text kept verbatim, refs as their xmlid). */
  readonly fields: Readonly<Record<string, string>>;
  /** Nested records grouped by the one2many field name. */
  readonly children: Readonly<Record<string, readonly XmlRecord[]>>;
}

interface MutableRecord {
  xmlid: string;
  model: string;
  sequence: number;
  parentXmlid: string | null;
  parentField: string | null;
  fields: Record<string, string>;
  children: Record<string, MutableRecord[]>;
}

type Frame =
  | { readonly kind: 'record'; readonly record: MutableRecord }
  | {
      readonly kind: 'field';
      readonly name: string;
      readonly owner: MutableRecord;
      text: string;
      hasChildren: boolean;
    }
  | { readonly kind: 'other' };

function nearestRecord(stack: readonly Frame[]): MutableRecord | null {
  for (let i = stack.length - 1; i >= 0; i -= 1) {
    const frame = stack[i];
    if (frame && frame.kind === 'record') return frame.record;
  }
  return null;
}

function nearestFieldName(stack: readonly Frame[]): string | null {
  for (let i = stack.length - 1; i >= 0; i -= 1) {
    const frame = stack[i];
    if (frame && frame.kind === 'field') return frame.name;
    if (frame && frame.kind === 'record') return null;
  }
  return null;
}

function attributes(text: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const match of text.matchAll(/([\w:-]+)="([^"]*)"/g)) {
    attrs[match[1] as string] = match[2] as string;
  }
  return attrs;
}

export function walkRecords(xml: string): XmlRecord[] {
  const records: MutableRecord[] = [];
  const stack: Frame[] = [];
  const tagRe = /<(\/?)([A-Za-z_][\w.:-]*)((?:"[^"]*"|[^>"])*?)(\/?)>/g;
  let lastIndex = 0;
  let position = 0;
  let match: RegExpExecArray | null;
  while ((match = tagRe.exec(xml)) !== null) {
    const text = xml.slice(lastIndex, match.index);
    lastIndex = tagRe.lastIndex;
    const top = stack[stack.length - 1];
    if (top && top.kind === 'field') top.text += text;

    const closing = match[1] === '/';
    const tag = match[2] as string;
    const selfClosing = match[4] === '/';
    if (closing) {
      if (tag === 'record') {
        const frame = stack.pop();
        if (!frame || frame.kind !== 'record') throw new Error('unbalanced </record>');
      } else if (tag === 'field') {
        const frame = stack.pop();
        if (!frame || frame.kind !== 'field') throw new Error('unbalanced </field>');
        if (!frame.hasChildren) frame.owner.fields[frame.name] = frame.text;
      } else if (stack.length > 0) {
        stack.pop();
      }
      continue;
    }
    if (tag === 'record') {
      const attrs = attributes(match[3] as string);
      const xmlid = attrs['id'];
      const model = attrs['model'];
      if (!xmlid || !model) throw new Error('record without id or model');
      position += 1;
      for (let i = stack.length - 1; i >= 0; i -= 1) {
        const frame = stack[i];
        if (frame && frame.kind === 'field') {
          frame.hasChildren = true;
          break;
        }
        if (frame && frame.kind === 'record') break;
      }
      const parent = nearestRecord(stack);
      const record: MutableRecord = {
        xmlid,
        model,
        sequence: position * 10,
        parentXmlid: parent ? parent.xmlid : null,
        parentField: parent ? nearestFieldName(stack) : null,
        fields: {},
        children: {},
      };
      if (parent) {
        const field = nearestFieldName(stack);
        if (field) {
          (parent.children[field] ??= []).push(record);
        }
      }
      records.push(record);
      stack.push({ kind: 'record', record });
      continue;
    }
    if (tag === 'field') {
      const attrs = attributes(match[3] as string);
      const name = attrs['name'];
      const owner = nearestRecord(stack);
      if (!name || !owner) throw new Error('field without name or owner');
      if (selfClosing) {
        // Refs as their xmlid, eval values verbatim (the report XML only uses
        // eval for booleans such as allow_foreign_vat and subformula=False).
        const literal = attrs['ref'] ?? attrs['eval'];
        if (literal !== undefined) owner.fields[name] = literal;
        continue;
      }
      stack.push({ kind: 'field', name, owner, text: '', hasChildren: false });
      continue;
    }
    if (!selfClosing) stack.push({ kind: 'other' });
  }
  return records;
}
