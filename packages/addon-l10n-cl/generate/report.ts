// Generates lib/tax-report.json from l10n_cl's tax report XML.
import {
  boolOrNull,
  nestedRecords,
  readXml,
  refField,
  textField,
  translated,
  writeBundle,
  type Translated,
} from './io';
import { findAll } from './xml';

interface ReportExpressionRow {
  readonly xmlid: string;
  readonly label: string;
  readonly engine: string;
  readonly formula: string;
}
interface ReportLineRow {
  readonly xmlid: string;
  readonly name: Translated | null;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly expressions: ReportExpressionRow[];
}

export async function generateTaxReport(): Promise<void> {
  const doc = await readXml('data/account_tax_report_data.xml');
  const reportRecord = findAll(doc, 'record').find(
    (record) => record.attrs.model === 'account.report',
  );
  if (!reportRecord) throw new Error('no account.report record');
  // The XML loader's auto_sequence counter: 10 per record of a model with a
  // sequence field, in document order. account.report.expression has none.
  const seq = { value: 0 };
  const nextSeq = (): number => (seq.value += 10);
  const reportSequence = nextSeq();
  const columns = nestedRecords(reportRecord, 'column_ids').map((column) => ({
    xmlid: column.attrs.id,
    name: translated(textField(column, 'name'), textField(column, 'name@es_419')),
    expressionLabel: textField(column, 'expression_label') ?? null,
    sequence: nextSeq(),
  }));
  const lines: ReportLineRow[] = [];
  const buildLines = (
    record: ReturnType<typeof nestedRecords>[number],
    parentXmlid: string | null,
  ): void => {
    const line: ReportLineRow = {
      xmlid: record.attrs.id!,
      name: translated(textField(record, 'name'), textField(record, 'name@es_419')),
      parentXmlid,
      sequence: nextSeq(),
      expressions: nestedRecords(record, 'expression_ids').map((expression) => ({
        xmlid: expression.attrs.id!,
        label: textField(expression, 'label') ?? '',
        engine: textField(expression, 'engine') ?? '',
        formula: textField(expression, 'formula') ?? '',
      })),
    };
    lines.push(line);
    for (const child of nestedRecords(record, 'children_ids')) buildLines(child, line.xmlid);
  };
  for (const line of nestedRecords(reportRecord, 'line_ids')) buildLines(line, null);
  const report = {
    provenance: { source: 'addons/l10n_cl/data/account_tax_report_data.xml' },
    counts: {
      reports: 1,
      columns: columns.length,
      lines: lines.length,
      expressions: lines.reduce((sum, line) => sum + line.expressions.length, 0),
    },
    report: {
      xmlid: reportRecord.attrs.id!,
      name: translated(textField(reportRecord, 'name'), textField(reportRecord, 'name@es_419')),
      rootReportXmlid: refField(reportRecord, 'root_report_id') ?? null,
      countryXmlid: refField(reportRecord, 'country_id') ?? null,
      allowForeignVat: boolOrNull(textField(reportRecord, 'allow_foreign_vat')),
      availabilityCondition: textField(reportRecord, 'availability_condition') ?? null,
      sequence: reportSequence,
      columns,
      lines,
    },
  };
  if (
    report.counts.columns !== 1 ||
    report.counts.lines !== 32 ||
    report.counts.expressions !== 32
  ) {
    throw new Error('tax report counts drifted: ' + JSON.stringify(report.counts));
  }
  await writeBundle('tax-report.json', report);
}
