/**
 * One-off generator for the Japan JCT tax report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_jp report XML files
 * and emits lib/report-bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-jp/generate/report.ts
 *
 * The XML declares account.report, account.report.column,
 * account.report.line and account.report.expression records, nested through
 * column_ids/line_ids/children_ids/expression_ids. Records are flattened in
 * document order with their parent relation preserved. Odoo's XML loader
 * values are kept verbatim: text field bodies (no strip), ref attributes as
 * xmlids, eval booleans, and eval many2many commands reduced to their refs.
 */
import {
  boolValue,
  collectRecords,
  field,
  refList,
  textValue,
  translated,
  type RawRecord,
  type Text,
} from './xml-records';

const repoRoot = `${import.meta.dir}/../../..`;
const odooOld = process.env['JP_ODOO_OLD'] ?? `${repoRoot}/../odoo-old`;
const dataDir = `${odooOld}/addons/l10n_jp/data`;
const outFile = `${import.meta.dir}/../lib/report-bundle.json`;

const FILES = [
  'account_report_jct_return.xml',
  'account_report_jct_accumulation_form.xml',
  'account_report_jct_accumulation_schedule_1_3.xml',
  'account_report_jct_accumulation_schedule_2_3.xml',
  'account_report_jct_accumulation_schedule_4_3.xml',
  'account_report_jct_accumulation_schedule_5_3.xml',
  'account_report_jct_deduction_form.xml',
  'account_report_jct_deduction_schedule_1_3.xml',
  'account_report_jct_deduction_schedule_2_3.xml',
  'account_report_jct_deduction_schedule_4_3.xml',
  'account_report_jct_deduction_schedule_5_3.xml',
] as const;

const sources = await Promise.all(FILES.map((file) => Bun.file(`${dataDir}/${file}`).text()));
const records: RawRecord[] = sources.flatMap((source) => collectRecords(source));
const recordByXmlid = new Map(records.map((r) => [r.xmlid, r]));

interface AggregationTerm {
  lineCode: string;
  expressionLabels: string[];
}

/** _get_aggregation_terms_details (account_report.py:969-995). */
function aggregationTerms(formula: string, subformula: string | null): AggregationTerm[] {
  const totals = new Map<string, Set<string>>();
  const add = (code: string, label: string): void => {
    const labels = totals.get(code) ?? new Set<string>();
    labels.add(label);
    totals.set(code, labels);
  };
  for (const term of formula.replace(/[\s()]/g, '').split(/[-+/*]/)) {
    if (term === '' || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
    const [code, label, ...rest] = term.split('.');
    if (!code || !label || rest.length > 0) {
      throw new Error(`unexpected aggregation term ${term}`);
    }
    add(code, label);
  }
  if (subformula) {
    const match = /^if_other_expr_(above|below)\((?<line_code>.+)[.](?<expr_label>.+),.+\)$/.exec(
      subformula,
    );
    if (match?.groups)
      add(match.groups['line_code'] as string, match.groups['expr_label'] as string);
  }
  return [...totals]
    .map(([lineCode, labels]) => ({ lineCode, expressionLabels: [...labels].sort() }))
    .sort((a, b) => (a.lineCode < b.lineCode ? -1 : a.lineCode > b.lineCode ? 1 : 0));
}

function references(
  engine: string,
  formula: string,
  subformula: string | null,
): { tags: string[]; aggregationTerms: AggregationTerm[] } {
  const tags = engine === 'tax_tags' ? [formula.replace(/^-+/, '')].filter((t) => t !== '') : [];
  const terms = engine === 'aggregation' ? aggregationTerms(formula, subformula) : [];
  return { tags, aggregationTerms: terms };
}

interface ExpressionJson {
  xmlid: string;
  label: string;
  engine: string;
  formula: string;
  subformula: string | null;
  references: { tags: string[]; aggregationTerms: AggregationTerm[] };
}

const expressions: ExpressionJson[] = records
  .filter((r) => r.model === 'account.report.expression')
  .map((r) => {
    const engine = textValue(r, 'engine') ?? '';
    const formula = textValue(r, 'formula') ?? '';
    const subformula = textValue(r, 'subformula');
    return {
      xmlid: r.xmlid,
      label: textValue(r, 'label') ?? '',
      engine,
      formula,
      subformula,
      references: references(engine, formula, subformula),
    };
  });
const expressionByXmlid = new Map(expressions.map((e) => [e.xmlid, e]));

interface LineJson {
  xmlid: string;
  code: string | null;
  name: Text;
  hierarchyLevel: number | null;
  parentXmlid: string | null;
  sequence: number | null;
  foldability: string;
  expressions: ExpressionJson[];
}

/** The account.report a nested record belongs to, following parent links. */
function reportOf(rec: RawRecord): string | null {
  let current: RawRecord | undefined = rec;
  while (current) {
    if (current.model === 'account.report') return current.xmlid;
    current = current.parentXmlid ? recordByXmlid.get(current.parentXmlid) : undefined;
  }
  return null;
}

/** _compute_foldability (account_report.py:490-502); no line here has groupby. */
function foldabilityOf(hasChildren: boolean, engines: readonly string[]): string {
  if (hasChildren) return 'always_unfolded';
  if (engines.some((e) => e === 'aggregation' || e === 'external')) return 'never_unfolded';
  return 'always_unfolded';
}

function lineToJson(rec: RawRecord): LineJson {
  const children = records.filter(
    (r) => r.parentXmlid === rec.xmlid && r.parentField === 'children_ids',
  );
  const exprs = records
    .filter((r) => r.parentXmlid === rec.xmlid && r.parentField === 'expression_ids')
    .map((r) => {
      const expr = expressionByXmlid.get(r.xmlid);
      if (!expr) throw new Error(`missing expression ${r.xmlid}`);
      return expr;
    });
  const engines = exprs.map((e) => e?.engine ?? '');
  const numberOf = (name: string): number | null =>
    textValue(rec, name) === null ? null : Number(textValue(rec, name));
  return {
    xmlid: rec.xmlid,
    code: textValue(rec, 'code'),
    name: translated(rec, 'name'),
    hierarchyLevel: numberOf('hierarchy_level'),
    // Only a line nested in children_ids has a parent line; a line under
    // line_ids is a root of its report.
    parentXmlid: rec.parentField === 'children_ids' ? rec.parentXmlid : null,
    sequence: numberOf('sequence'),
    foldability: foldabilityOf(children.length > 0, engines),
    expressions: exprs,
  };
}

const reports = records
  .filter((r) => r.model === 'account.report' && r.parentField === null)
  .map((rec) => ({
    xmlid: rec.xmlid,
    name: translated(rec, 'name'),
    sequence: textValue(rec, 'sequence') === null ? null : Number(textValue(rec, 'sequence')),
    countryRef: field(rec, 'country_id')?.ref ?? null,
    rootReportRef: field(rec, 'root_report_id')?.ref ?? null,
    availabilityCondition: textValue(rec, 'availability_condition'),
    activeFallback: boolValue(rec, 'active_fallback'),
    useSections: boolValue(rec, 'use_sections'),
    sectionReportXmlids: refList(rec, 'section_report_ids'),
    columns: records
      .filter((r) => r.model === 'account.report.column' && reportOf(r) === rec.xmlid)
      .map((r) => ({
        xmlid: r.xmlid,
        name: translated(r, 'name'),
        expressionLabel: textValue(r, 'expression_label'),
        sequence: textValue(r, 'sequence') === null ? null : Number(textValue(r, 'sequence')),
      })),
    // Flattened in document order: nested lines keep their parentXmlid.
    lines: records
      .filter((r) => r.model === 'account.report.line' && reportOf(r) === rec.xmlid)
      .map(lineToJson),
  }));

const counts = {
  reports: reports.length,
  columns: reports.reduce((n, r) => n + r.columns.length, 0),
  lines: records.filter((r) => r.model === 'account.report.line').length,
  expressions: expressions.length,
  taxTagExpressions: expressions.filter((e) => e.engine === 'tax_tags').length,
  aggregationExpressions: expressions.filter((e) => e.engine === 'aggregation').length,
  externalExpressions: expressions.filter((e) => e.engine === 'external').length,
};
const expected: Record<keyof typeof counts, number> = {
  reports: 12,
  columns: 29,
  lines: 372,
  expressions: 1069,
  taxTagExpressions: 120,
  aggregationExpressions: 889,
  externalExpressions: 60,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}
const assembledLines = reports.reduce((n, r) => n + r.lines.length, 0);
if (assembledLines !== counts.lines) {
  throw new Error(
    `line assembly drift: ${assembledLines} lines in reports, ${counts.lines} records`,
  );
}
const assembledExpressions = reports.reduce(
  (n, r) => n + r.lines.reduce((m, l) => m + l.expressions.length, 0),
  0,
);
if (assembledExpressions !== counts.expressions) {
  throw new Error(
    `expression assembly drift: ${assembledExpressions} in lines, ${counts.expressions} records`,
  );
}
const reportXmlids = new Set(reports.map((r) => r.xmlid));
for (const report of reports) {
  for (const section of report.sectionReportXmlids) {
    if (!reportXmlids.has(section.replace(/^l10n_jp\./, ''))) {
      throw new Error(`dangling section report: ${report.xmlid} -> ${section}`);
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_jp',
    odooCommit: '67611077d3ee',
    sources: FILES.map((f) => `data/${f}`),
  },
  counts,
  reports,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
