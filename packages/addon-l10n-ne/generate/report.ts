/**
 * One-off generator for the Niger VAT report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee)
 * addons/l10n_ne/data/account_tax_report_data.xml and emits
 * lib/report-bundle.json. Run from the repository root:
 *
 *   ODOO_OLD_ADDONS=/path/to/odoo-old/addons bun run packages/addon-l10n-ne/generate/report.ts
 *
 * The XML sets no sequence: `sequence` reproduces Odoo's XML-loader
 * auto_sequence counter (10, 20, ... shared across every record of a model
 * having a sequence field, odoo/tools/convert.py:473-477, :662-666), so the
 * report is 10, the column 20 and the 25 lines 30-270 in depth-first document
 * order. `foldability` reproduces _compute_foldability
 * (addons/account/models/account_report.py:490-502). `references` records
 * what each verbatim formula reads, following the model code: tax_tags
 * formulas name a tax tag (`formula.lstrip('-')`, account_account_tag.py:87-95),
 * aggregation formulas sum line_code.expression_label terms, and account_codes
 * formulas name account code prefixes (ACCOUNT_CODES_ENGINE_TERM_REGEX,
 * account_report.py:30-35; none in this file). Text and external formulas are
 * literal strings, so they record no references.
 */
import { resolve } from 'node:path';

import { boolOf, countryCodeOf } from './values';
import { childrenOf, parseXml, textOf, type XmlElement } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const addonsRoot = process.env.ODOO_OLD_ADDONS ?? resolve(repoRoot, '../odoo-old/addons');
const sourceFile = resolve(addonsRoot, 'l10n_ne/data/account_tax_report_data.xml');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

/** French translations that live in i18n/fr.po, not in the XML. */
const PO_FR: Readonly<Record<string, string>> = {
  // l10n_ne/i18n/fr.po:61-63
  Regularisation: 'Régularisations',
};

interface XmlRecord {
  readonly xmlid: string;
  readonly model: string;
  readonly parentXmlid: string | null;
  readonly fields: ReadonlyMap<string, XmlElement>;
}

/** Flattens the <record> tree in document order (parent before children). */
function collectRecords(root: XmlElement): XmlRecord[] {
  const out: XmlRecord[] = [];
  const visit = (el: XmlElement, parentXmlid: string | null): void => {
    // The document root wraps everything in <odoo>; descend to the records.
    for (const child of el.children) {
      if (typeof child !== 'string' && child.name !== 'record') visit(child, parentXmlid);
    }
    for (const recordEl of childrenOf(el, 'record')) {
      const xmlid = recordEl.attrs.id ?? '';
      if (!xmlid) throw new Error('record without id');
      const fields = new Map<string, XmlElement>();
      for (const fieldEl of childrenOf(recordEl, 'field')) {
        const name = fieldEl.attrs.name;
        if (name && !fields.has(name)) fields.set(name, fieldEl);
      }
      out.push({ xmlid, model: recordEl.attrs.model ?? '', parentXmlid, fields });
      for (const fieldEl of fields.values()) {
        if (childrenOf(fieldEl, 'record').length > 0) visit(fieldEl, xmlid);
      }
    }
  };
  visit(root, null);
  return out;
}

const fieldEl = (rec: XmlRecord, name: string): XmlElement | null => rec.fields.get(name) ?? null;
const fieldText = (rec: XmlRecord, name: string): string | null => {
  const el = fieldEl(rec, name);
  if (el === null) return null;
  const evalAttr = el.attrs.eval;
  // <field ... eval="False"/> writes an empty value to a char field.
  if (evalAttr !== undefined) return evalAttr === 'False' ? null : evalAttr;
  return textOf(el);
};
const fieldRef = (rec: XmlRecord, name: string): string | null =>
  fieldEl(rec, name)?.attrs.ref ?? null;
const fieldBool = (rec: XmlRecord, name: string): boolean | null => {
  const el = fieldEl(rec, name);
  if (!el) return null;
  return boolOf(el.attrs.eval ?? textOf(el));
};

function translated(rec: XmlRecord, name: string): { en_US?: string; fr_FR?: string } {
  const en = fieldText(rec, name) ?? '';
  const fr = fieldText(rec, `${name}@fr`) ?? PO_FR[en] ?? '';
  const text: { en_US?: string; fr_FR?: string } = {};
  if (en) text.en_US = en;
  if (fr) text.fr_FR = fr;
  return text;
}

interface NeReferences {
  readonly tags: readonly string[];
  readonly lineCodes: readonly string[];
  readonly accountCodes: readonly string[];
}

function referencesOf(engine: string, formula: string): NeReferences {
  if (engine === 'tax_tags') {
    return { tags: [formula.replace(/^-+/, '')], lineCodes: [], accountCodes: [] };
  }
  if (engine === 'aggregation') {
    const codes = [
      ...formula.matchAll(/(?<![\w.])([A-Za-z][A-Za-z0-9_]*)\.[A-Za-z_][A-Za-z0-9_]*/g),
    ].map((match) => match[1] as string);
    return { tags: [], lineCodes: [...new Set(codes)], accountCodes: [] };
  }
  if (engine === 'account_codes') {
    const prefixes = formula
      .split(/(?=[+-])/)
      .map((term) => term.trim().match(/^[+-]?([A-Za-z\d.]*)/)?.[1] ?? '')
      .filter((prefix) => prefix !== '');
    return { tags: [], lineCodes: [], accountCodes: [...new Set(prefixes)] };
  }
  return { tags: [], lineCodes: [], accountCodes: [] };
}

const records = collectRecords(parseXml(await Bun.file(sourceFile).text()));
const reportRec = records.find((rec) => rec.model === 'account.report');
if (!reportRec) throw new Error('no account.report record');

// Odoo's XML loader auto-sequences every record of a model with a sequence
// field, sharing one counter per XML file, in creation (document) order.
const SEQUENCED = new Set(['account.report', 'account.report.column', 'account.report.line']);
const sequences = new Map<string, number>();
let sequence = 0;
for (const rec of records) {
  if (SEQUENCED.has(rec.model)) sequences.set(rec.xmlid, (sequence += 10));
}

const columns = records
  .filter((rec) => rec.model === 'account.report.column')
  .map((rec) => ({
    xmlid: rec.xmlid,
    name: translated(rec, 'name'),
    expressionLabel: fieldText(rec, 'expression_label') ?? '',
    sequence: sequences.get(rec.xmlid) ?? null,
  }));

const lineXmlids = new Set(
  records.filter((rec) => rec.model === 'account.report.line').map((rec) => rec.xmlid),
);
const lines = records
  .filter((rec) => rec.model === 'account.report.line')
  .map((rec) => {
    const expressions = records
      .filter(
        (child) => child.parentXmlid === rec.xmlid && child.model === 'account.report.expression',
      )
      .map((child) => {
        const engine = fieldText(child, 'engine') ?? '';
        const formula = fieldText(child, 'formula') ?? '';
        return {
          xmlid: child.xmlid,
          label: fieldText(child, 'label') ?? '',
          engine,
          formula,
          subformula: fieldText(child, 'subformula'),
          // account.report.expression.date_scope default (account_report.py:694-705).
          dateScope: fieldText(child, 'date_scope') ?? 'strict_range',
          carryoverTarget: fieldText(child, 'carryover_target'),
          references: referencesOf(engine, formula),
        };
      });
    const hasChildren = records.some(
      (child) => child.parentXmlid === rec.xmlid && child.model === 'account.report.line',
    );
    const aggregates = expressions.some(
      (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
    );
    const foldability = hasChildren
      ? 'always_unfolded'
      : aggregates
        ? 'never_unfolded'
        : 'always_unfolded';
    return {
      xmlid: rec.xmlid,
      code: fieldText(rec, 'code') ?? '',
      name: translated(rec, 'name'),
      hierarchyLevel: Number(fieldText(rec, 'hierarchy_level') ?? '0'),
      // Top-level lines are nested under the report's line_ids, not a line.
      parentXmlid:
        rec.parentXmlid !== null && lineXmlids.has(rec.parentXmlid) ? rec.parentXmlid : null,
      sequence: sequences.get(rec.xmlid) ?? null,
      foldability,
      expressions,
    };
  });

const expressions = lines.flatMap((line) => line.expressions);
const lineCodes = new Set(lines.map((line) => line.code));
for (const line of lines) {
  if (line.parentXmlid !== null && !lines.some((parent) => parent.xmlid === line.parentXmlid)) {
    throw new Error(`dangling parent line: ${line.xmlid} -> ${line.parentXmlid}`);
  }
  for (const expression of line.expressions) {
    for (const code of expression.references.lineCodes) {
      if (!lineCodes.has(code)) {
        throw new Error(`dangling aggregation reference: ${expression.xmlid} -> ${code}`);
      }
    }
  }
}
const byEngine = (engine: string) => expressions.filter((e) => e.engine === engine).length;
const expected = { lines: 25, expressions: 22, taxTags: 12, aggregation: 7, external: 3 };
const actual = {
  lines: lines.length,
  expressions: expressions.length,
  taxTags: byEngine('tax_tags'),
  aggregation: byEngine('aggregation'),
  external: byEngine('external'),
};
for (const key of Object.keys(expected) as (keyof typeof expected)[]) {
  if (actual[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${actual[key]}, expected ${expected[key]}`);
  }
}

const report = {
  xmlid: reportRec.xmlid,
  name: translated(reportRec, 'name'),
  countryCode: countryCodeOf(fieldRef(reportRec, 'country_id') ?? ''),
  rootReportRef: fieldRef(reportRec, 'root_report_id'),
  allowForeignVat: fieldBool(reportRec, 'allow_foreign_vat'),
  availabilityCondition: fieldText(reportRec, 'availability_condition'),
  sequence: sequences.get(reportRec.xmlid) ?? null,
  columns,
  lines,
};

const bundle = {
  provenance: {
    module: 'l10n_ne',
    odooCommit: '67611077d3ee',
    source: 'data/account_tax_report_data.xml',
  },
  counts: {
    reports: 1,
    columns: columns.length,
    lines: lines.length,
    expressions: expressions.length,
    byEngine: {
      tax_tags: actual.taxTags,
      aggregation: actual.aggregation,
      external: actual.external,
    },
  },
  report,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(bundle.counts, null, 2)}\n`);
