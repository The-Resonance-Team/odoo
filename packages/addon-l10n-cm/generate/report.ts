/**
 * Generate lib/report-bundle.json from the pinned Odoo 20 l10n_cm tax report.
 *
 * Run from the package directory:
 *   bun generate/report.ts /path/to/odoo-old/addons/l10n_cm
 * The generated JSON is committed (after the repository formatter,
 * bun fmt lib/report-bundle.json) and the package never reads Odoo at runtime.
 */
import { parseXml, type XmlNode } from './xml';

/** Pinned Odoo 20 commit the data was transcribed from. */
const ODOO_COMMIT = '67611077d3eee3553491e6e6a8afe5d538dbeb7b';

const reference = Bun.argv[2];
if (!reference) {
  throw new Error('usage: bun generate/report.ts <l10n_cm source directory>');
}

const source = await Bun.file(reference + '/data/account_tax_report_data.xml').text();

type Fields = ReadonlyMap<string, XmlNode>;

const recordFields = (record: XmlNode): Fields => {
  const fields = new Map<string, XmlNode>();
  for (const child of record.children) {
    if (child.tag === 'field' && child.attrs.name) fields.set(child.attrs.name, child);
  }
  return fields;
};

const fieldText = (fields: Fields, name: string): string | null => {
  const field = fields.get(name);
  return field ? field.text.trim() : null;
};

const fieldRef = (fields: Fields, name: string): string | null =>
  fields.get(name)?.attrs.ref ?? null;

/** A boolean field written as text content or as an eval attribute. */
const fieldBoolean = (fields: Fields, name: string): boolean => {
  const field = fields.get(name);
  if (!field) return false;
  const value = field.text.trim() || field.attrs.eval || '';
  return value === 'True' || value === '1';
};

const childRecords = (fields: Fields, name: string): readonly XmlNode[] =>
  fields.get(name)?.children.filter((child) => child.tag === 'record') ?? [];

const translated = (fields: Fields, name: string): Record<string, string> => {
  const en = fieldText(fields, name) ?? '';
  const fr = fieldText(fields, name + '@fr') ?? '';
  return { en_US: en, ...(fr ? { fr } : {}) };
};

/** Odoo's tax_tags reference: the tag name is the formula without leading '-'. */
const taxTagReferences = (formula: string): readonly string[] => {
  const tag = formula.replace(/^-+/, '').trim();
  return tag ? [tag] : [];
};

/** Odoo's aggregation terms (_get_aggregation_terms_details): each code.total term names its line code. */
const aggregationReferences = (formula: string): readonly string[] => {
  const codes: string[] = [];
  for (const term of formula.replace(/[\s()]/g, '').split(/[-+/*]/)) {
    if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
    const lineCode = term.split('.')[0];
    if (lineCode && !codes.includes(lineCode)) codes.push(lineCode);
  }
  return codes;
};

const references = (engine: string, formula: string) => ({
  tags: engine === 'tax_tags' ? taxTagReferences(formula) : [],
  lineCodes: engine === 'aggregation' ? aggregationReferences(formula) : [],
  // No account_codes expression exists in this report.
  accountCodes: [],
});

const parseExpression = (record: XmlNode) => {
  const fields = recordFields(record);
  const engine = fieldText(fields, 'engine') ?? '';
  const formula = fieldText(fields, 'formula') ?? '';
  return {
    xmlid: record.attrs.id,
    label: fieldText(fields, 'label') ?? '',
    engine,
    formula,
    subformula: fieldText(fields, 'subformula'),
    dateScope: fieldText(fields, 'date_scope') ?? 'strict_range',
    carryoverTarget: fieldText(fields, 'carryover_target') || null,
    references: references(engine, formula),
  };
};

interface MutableLine {
  xmlid: string;
  code: string | null;
  name: Record<string, string>;
  hierarchyLevel: number;
  parentXmlid: string | null;
  sequence: number;
  foldability: string;
  expressions: ReturnType<typeof parseExpression>[];
}

let sequence = 0;
const nextSequence = (): number => (sequence += 10);

const lines: MutableLine[] = [];

const walkLine = (record: XmlNode, parent: MutableLine | null): void => {
  const fields = recordFields(record);
  const children = childRecords(fields, 'children_ids');
  const expressions = childRecords(fields, 'expression_ids').map(parseExpression);
  const explicitLevel = fieldText(fields, 'hierarchy_level');
  const hierarchyLevel =
    explicitLevel !== null
      ? Number(explicitLevel)
      : parent
        ? parent.hierarchyLevel + (parent.hierarchyLevel === 0 ? 3 : 2)
        : 1;
  const line: MutableLine = {
    xmlid: record.attrs.id,
    code: fieldText(fields, 'code'),
    name: translated(fields, 'name'),
    hierarchyLevel,
    parentXmlid: parent?.xmlid ?? null,
    sequence: nextSequence(),
    foldability:
      fieldText(fields, 'foldability') ??
      (children.length > 0
        ? 'always_unfolded'
        : expressions.some((e) => e.engine === 'aggregation' || e.engine === 'external')
          ? 'never_unfolded'
          : 'always_unfolded'),
    expressions,
  };
  lines.push(line);
  for (const child of children) walkLine(child, line);
};

const reportRecord = parseXml(source).children.find(
  (child) => child.tag === 'record' && child.attrs.model === 'account.report',
);
if (!reportRecord) throw new Error('no account.report record in the tax report data');

const fields = recordFields(reportRecord);
const reportSequence = nextSequence();
const columns = childRecords(fields, 'column_ids').map((record) => {
  const columnFields = recordFields(record);
  return {
    xmlid: record.attrs.id,
    sequence: nextSequence(),
    name: translated(columnFields, 'name'),
    expressionLabel: fieldText(columnFields, 'expression_label') ?? '',
    figureType: fieldText(columnFields, 'figure_type') ?? 'monetary',
  };
});
for (const lineRecord of childRecords(fields, 'line_ids')) walkLine(lineRecord, null);

const report = {
  xmlid: reportRecord.attrs.id,
  name: translated(fields, 'name'),
  countryRef: fieldRef(fields, 'country_id'),
  rootReportRef: fieldRef(fields, 'root_report_id'),
  sequence: reportSequence,
  allowForeignVat: fieldBoolean(fields, 'allow_foreign_vat'),
  availabilityCondition: fieldText(fields, 'availability_condition'),
  columns,
  lines,
};

const bundle = {
  provenance: {
    addon: 'l10n_cm',
    odooCommit: ODOO_COMMIT,
    source: 'data/account_tax_report_data.xml',
  },
  report,
};

await Bun.write('lib/report-bundle.json', JSON.stringify(bundle, null, 2) + '\n');
