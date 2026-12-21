/**
 * One-off generator for the Türkiye tax report structures.
 *
 * Reads the pinned odoo-old (Odoo 20) l10n_tr report XML files and emits
 * lib/report-bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-tr/generate/report.ts /path/to/odoo-old
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_tr/data/account_tax_report_data.xml (KDV report)
 *   addons/l10n_tr/data/account_tax_report_stamp_tax.xml (stamp tax report)
 *
 * Sequence reproduces the XML loader's auto_sequence counter
 * (odoo/tools/convert.py:628, :661-664): `<odoo auto_sequence="1">` starts at
 * 0 and every record of a model with a sequence field that sets no explicit
 * sequence takes the next multiple of 10, across models, in document order.
 * Expression records have no sequence field and do not consume a value.
 *
 * References follow the model code: tax_tags formulas name a tag
 * (account_account_tag.py:87-95, lstrip('-')), aggregation formulas are sums
 * of line_code.expression_label terms (account_report.py:972-995) and
 * account_codes formulas name account code prefixes (none here).
 */
import { resolve } from 'node:path';

import { fieldNode, fieldRecords, fieldText, parseXml, type XmlNode } from './xml';

const odooOld = process.argv[2];
if (!odooOld) {
  throw new Error('usage: bun run packages/addon-l10n-tr/generate/report.ts <odoo-old root>');
}
const l10nDir = resolve(odooOld, 'addons/l10n_tr');
const outFile = resolve(import.meta.dir, '../lib/report-bundle.json');

const SOURCES = [
  'data/account_tax_report_data.xml',
  'data/account_tax_report_stamp_tax.xml',
] as const;

const SEQUENCED_MODELS: ReadonlySet<string> = new Set([
  'account.report',
  'account.report.column',
  'account.report.line',
]);

class AutoSequence {
  private next = 0;

  take(model: string, explicit: number | null): number | null {
    if (explicit !== null) return explicit;
    if (!SEQUENCED_MODELS.has(model)) return null;
    this.next += 10;
    return this.next;
  }
}

interface Translated {
  en_US?: string;
  tr_TR?: string;
}

function translated(node: XmlNode, name: string): Translated {
  const out: Translated = {};
  const base = fieldText(node, name);
  const turkish = fieldText(node, `${name}@tr`);
  if (base) out.en_US = base;
  if (turkish) out.tr_TR = turkish;
  return out;
}

function fieldRef(node: XmlNode, name: string): string | null {
  return fieldNode(node, name)?.attrs['ref'] ?? null;
}

function fieldBool(node: XmlNode, name: string): boolean | null {
  const field = fieldNode(node, name);
  if (!field) return null;
  const value = field.attrs['eval'] ?? field.text.trim();
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

function xmlidOf(node: XmlNode): string {
  const xmlid = node.attrs['id'];
  if (!xmlid) throw new Error(`record without id: ${node.tag}`);
  return xmlid;
}

interface References {
  tags: string[];
  lineCodes: string[];
  accountCodes: string[];
}

const NUMERIC_TERM = /^([0-9]*[.])?[0-9]*$/;

function referencesOf(engine: string, formula: string): References {
  const references: References = { tags: [], lineCodes: [], accountCodes: [] };
  if (engine === 'tax_tags') {
    const normalized = formula.trim().replace(/\s+/g, ' ');
    references.tags.push(normalized.replace(/^-/, ''));
  } else if (engine === 'aggregation') {
    const terms = formula.replace(/[\s()]/g, '').split(/[-+/*]/);
    for (const term of terms) {
      if (!term || NUMERIC_TERM.test(term)) continue;
      references.lineCodes.push(term.split('.')[0] as string);
    }
  } else if (engine === 'account_codes') {
    throw new Error(
      'account_codes references are not implemented: no such expression in this data',
    );
  }
  return references;
}

function buildExpression(node: XmlNode): unknown {
  const explicitSequence = fieldText(node, 'sequence');
  if (explicitSequence !== null) throw new Error('expression with a sequence field is unexpected');
  const engine = fieldText(node, 'engine') ?? '';
  const formula = fieldNode(node, 'formula')?.text ?? '';
  return {
    xmlid: xmlidOf(node),
    label: fieldText(node, 'label') ?? '',
    engine,
    formula,
    subformula: fieldNode(node, 'subformula')?.text.trim() || null,
    dateScope: fieldNode(node, 'date_scope')?.text.trim() || 'strict_range',
    carryoverTarget: fieldNode(node, 'carryover_target')?.text.trim() || null,
    references: referencesOf(engine, formula),
  };
}

interface RawLine {
  xmlid: string;
  code: string | null;
  name: Translated;
  hierarchyLevel: number;
  parentXmlid: string | null;
  sequence: number | null;
  expressions: unknown[];
}

function buildReport(reportNode: XmlNode): unknown {
  const seq = new AutoSequence();
  const reportSequence = seq.take(
    'account.report',
    fieldText(reportNode, 'sequence') ? Number(fieldText(reportNode, 'sequence')) : null,
  );
  const columns = fieldRecords(reportNode, 'column_ids').map((node) => ({
    xmlid: xmlidOf(node),
    sequence: seq.take(
      'account.report.column',
      fieldText(node, 'sequence') ? Number(fieldText(node, 'sequence')) : null,
    ),
    name: translated(node, 'name'),
    expressionLabel: fieldText(node, 'expression_label') ?? '',
    figureType: fieldText(node, 'figure_type'),
  }));

  const rawLines: RawLine[] = [];
  const walkLine = (node: XmlNode, parentXmlid: string | null): void => {
    const xmlid = xmlidOf(node);
    rawLines.push({
      xmlid,
      code: fieldText(node, 'code'),
      name: translated(node, 'name'),
      hierarchyLevel: Number(fieldText(node, 'hierarchy_level') ?? '0'),
      parentXmlid,
      sequence: seq.take(
        'account.report.line',
        fieldText(node, 'sequence') ? Number(fieldText(node, 'sequence')) : null,
      ),
      expressions: fieldRecords(node, 'expression_ids').map(buildExpression),
    });
    for (const child of fieldRecords(node, 'children_ids')) walkLine(child, xmlid);
  };
  for (const node of fieldRecords(reportNode, 'line_ids')) walkLine(node, null);

  const parents = new Set(rawLines.flatMap((line) => (line.parentXmlid ? [line.parentXmlid] : [])));
  const lines = rawLines.map((line) => {
    const aggregates = (line.expressions as { engine: string }[]).some(
      (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
    );
    // _compute_foldability (account_report.py:490-502); no groupby is set here.
    const foldability = parents.has(line.xmlid)
      ? 'always_unfolded'
      : aggregates
        ? 'never_unfolded'
        : 'always_unfolded';
    return { ...line, foldability };
  });

  return {
    xmlid: xmlidOf(reportNode),
    name: translated(reportNode, 'name'),
    rootReportRef: fieldRef(reportNode, 'root_report_id'),
    countryRef: fieldRef(reportNode, 'country_id'),
    allowForeignVat: fieldBool(reportNode, 'allow_foreign_vat'),
    availabilityCondition: fieldText(reportNode, 'availability_condition'),
    sequence: reportSequence,
    columns,
    lines,
  };
}

const sources = await Promise.all(
  SOURCES.map(async (source) => ({
    source,
    tree: parseXml(await Bun.file(resolve(l10nDir, source)).text()),
  })),
);
const reports: unknown[] = [];
for (const { source, tree } of sources) {
  const odoo = tree.children.find((child) => child.tag === 'odoo');
  if (!odoo) throw new Error(`no <odoo> root in ${source}`);
  if (odoo.attrs['auto_sequence'] !== '1') throw new Error(`unexpected auto_sequence in ${source}`);
  const reportRecords = odoo.children.filter(
    (child) => child.tag === 'record' && child.attrs['model'] === 'account.report',
  );
  if (reportRecords.length !== 1) throw new Error(`expected one account.report in ${source}`);
  reports.push(buildReport(reportRecords[0] as XmlNode));
}

const bundle = {
  provenance: { module: 'l10n_tr', odooCommit: '67611077d3ee', sources: SOURCES },
  reports,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
// Keep the generated data in the repository's formatter output so `bun fmt --check` stays green.
const formatted = Bun.spawnSync(['bun', 'fmt', outFile]);
if (formatted.exitCode !== 0) throw new Error(`bun fmt ${outFile} failed`);
process.stdout.write(
  `wrote ${outFile}\n${JSON.stringify(
    (reports as { xmlid: string; columns: unknown[]; lines: { expressions: unknown[] }[] }[]).map(
      (r) => ({
        xmlid: r.xmlid,
        columns: r.columns.length,
        lines: r.lines.length,
        expressions: r.lines.reduce((sum, line) => sum + line.expressions.length, 0),
      }),
    ),
  )}\n`,
);
