/**
 * Odoo XML data-file record walker.
 *
 * Mirrors the loader semantics that matter for a static bundle
 * (odoo/tools/convert.py:_tag_record):
 * - records are keyed by their xmlid: a repeated <record id="..."> element
 *   updates the same row, later scalar fields overwrite earlier ones and
 *   nested records are added to the existing relational field;
 * - the auto_sequence counter is one counter per file, advanced by 10 for
 *   every record element of a model having a sequence field, even when the
 *   element updates an existing row (convert.py:628, 661-666).
 */
import type { XmlNode } from './xml';

export interface ScalarValue {
  readonly text: string;
  readonly ref: string | null;
  /** The raw eval attribute, e.g. 'False'; null when the field is plain text. */
  readonly evalExpr: string | null;
}

export interface Rec {
  readonly model: string;
  readonly id: string;
  readonly fields: Map<string, ScalarValue>;
  sequence: number;
}

/** Models of vat_report.xml that declare a sequence field. */
const SEQUENCED = new Set(['account.report', 'account.report.column', 'account.report.line']);

export interface RecordSet {
  /** One merged record per xmlid, in first-occurrence order. */
  readonly records: readonly Rec[];
  /** Child line xmlid -> parent line xmlid (the last occurrence wins). */
  readonly parentLine: ReadonlyMap<string, string>;
  /** Expression xmlid -> report line xmlid (the last occurrence wins). */
  readonly parentExpression: ReadonlyMap<string, string>;
}

export function loadRecords(root: XmlNode): RecordSet {
  const byKey = new Map<string, Rec>();
  const order: Rec[] = [];
  const parentLine = new Map<string, string>();
  const parentExpression = new Map<string, string>();
  let counter = 0;

  const ingest = (container: XmlNode, parent: Rec | null): void => {
    for (const el of container.children) {
      if (el.tag !== 'record') continue;
      const model = el.attrs['model'] ?? '';
      const id = el.attrs['id'] ?? '';
      const key = model + ':' + id;
      let rec = byKey.get(key);
      if (!rec) {
        rec = { model, id, fields: new Map(), sequence: 0 };
        byKey.set(key, rec);
        order.push(rec);
      }
      if (SEQUENCED.has(model)) {
        counter += 10;
        rec.sequence = counter;
      }
      if (parent?.model === 'account.report.line') {
        if (model === 'account.report.line') parentLine.set(id, parent.id);
        if (model === 'account.report.expression') parentExpression.set(id, parent.id);
      }
      for (const field of el.children) {
        if (field.tag !== 'field') continue;
        const nested = field.children.filter((c) => c.tag === 'record');
        if (nested.length > 0) {
          ingest({ ...field, children: nested }, rec);
          continue;
        }
        rec.fields.set(field.attrs['name'] ?? '', {
          text: field.text.trim(),
          ref: field.attrs['ref'] ?? null,
          evalExpr: field.attrs['eval'] ?? null,
        });
      }
    }
  };

  ingest(root, null);
  return { records: order, parentLine, parentExpression };
}
