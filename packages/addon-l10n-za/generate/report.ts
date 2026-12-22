/**
 * One-off parser for l10n_za/data/account_tax_report_data.xml.
 *
 * Reproduces what the Odoo XML loader stores for the records this bundle
 * represents:
 *   - auto_sequence (odoo/tools/convert.py:473, :662-666): one counter shared
 *     by every record of a model having a sequence field, in tagging order
 *     (depth-first document order, children after their parent).
 *   - hierarchy_level (account_report.py:468-475): the XML value when given,
 *     else parent level + 3 for a level-0 parent, + 2 otherwise, 1 at root.
 *   - foldability (account_report.py:490-502): children => always_unfolded,
 *     else aggregation/external expression => never_unfolded, else
 *     always_unfolded. The aggregation_formula shortcut creates an
 *     aggregation expression through its inverse (account_report.py:581-...).
 *   - tax_tags references (account_account_tag.py:87-95): the tag name is
 *     the formula without its leading '-'.
 *   - aggregation references (account_report.py:972-995): every
 *     line_code.expression_label term.
 *   - date_scope default strict_range (account_report.py:693-702).
 * The inverse-created aggregation expressions themselves are ORM loading and
 * are not represented; the verbatim aggregationFormula stays on the line.
 */
import { parseXml, type XmlElement } from './xml';

interface XmlRecord {
  readonly id: string;
  readonly model: string;
  readonly fields: ReadonlyMap<string, XmlFieldValue>;
}

type XmlFieldValue =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'eval'; readonly value: string }
  | { readonly kind: 'ref'; readonly value: string }
  | { readonly kind: 'records'; readonly records: readonly XmlRecord[] };

export interface ZaReportReferencesJson {
  readonly tags: readonly string[];
  readonly lineCodes: readonly string[];
  readonly accountCodes: readonly string[];
}

export interface ZaReportExpressionJson {
  readonly xmlid: string;
  readonly label: string;
  readonly engine: string;
  readonly formula: string;
  readonly subformula: string | null;
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: ZaReportReferencesJson;
}

export interface ZaReportLineJson {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: { readonly en_US?: string };
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: string;
  readonly aggregationFormula: string | null;
  readonly references: ZaReportReferencesJson;
  readonly expressions: readonly ZaReportExpressionJson[];
}

export interface ZaReportJson {
  readonly xmlid: string;
  readonly name: { readonly en_US?: string };
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly sequence: number;
  readonly columns: readonly {
    readonly xmlid: string;
    readonly sequence: number;
    readonly name: { readonly en_US?: string };
    readonly expressionLabel: string;
    readonly figureType: string;
  }[];
  readonly lines: readonly ZaReportLineJson[];
}

function recordOf(element: XmlElement): XmlRecord {
  const id = element.attrs['id'];
  const model = element.attrs['model'];
  if (!id || !model) throw new Error('record without id/model');
  const fields = new Map<string, XmlFieldValue>();
  for (const child of element.children) {
    if (child.tag !== 'field') continue;
    const name = child.attrs['name'];
    if (!name) throw new Error(`field without name in ${id}`);
    const nested = child.children.filter((c) => c.tag === 'record');
    if (nested.length > 0) {
      fields.set(name, { kind: 'records', records: nested.map(recordOf) });
    } else if (child.attrs['ref'] !== undefined) {
      fields.set(name, { kind: 'ref', value: child.attrs['ref'] });
    } else if (child.attrs['eval'] !== undefined) {
      fields.set(name, { kind: 'eval', value: child.attrs['eval'] });
    } else {
      // _eval_xml keeps Char/Text content verbatim (odoo/tools/convert.py:156-159).
      fields.set(name, { kind: 'text', text: child.text });
    }
  }
  return { id, model, fields };
}

function textOf(rec: XmlRecord, name: string): string | null {
  const value = rec.fields.get(name);
  return value?.kind === 'text' && value.text !== '' ? value.text : null;
}

function refOf(rec: XmlRecord, name: string): string {
  const value = rec.fields.get(name);
  if (value?.kind !== 'ref') throw new Error(`${rec.id}: ${name} is not a ref`);
  return value.value;
}

function recordsOf(rec: XmlRecord, name: string): readonly XmlRecord[] {
  const value = rec.fields.get(name);
  return value?.kind === 'records' ? value.records : [];
}

function translated(text: string | null): { en_US?: string } {
  return text ? { en_US: text } : {};
}

function aggregationLineCodes(formula: string): string[] {
  const codes = new Set<string>();
  const compact = formula.replace(/[\s()]/g, '');
  for (const term of compact.split(/[-+/*]/)) {
    if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
    const code = term.split('.')[0];
    if (code) codes.add(code);
  }
  return [...codes];
}

function referencesOf(engine: string, formula: string): ZaReportReferencesJson {
  const tags: string[] = [];
  const lineCodes: string[] = [];
  if (engine === 'tax_tags') {
    tags.push(formula.trim().replace(/\s+/g, ' ').replace(/^-/, ''));
  } else if (engine === 'aggregation') {
    lineCodes.push(...aggregationLineCodes(formula));
  }
  return { tags, lineCodes, accountCodes: [] };
}

function mergeReferences(
  expressions: readonly ZaReportExpressionJson[],
  aggregationFormula: string | null,
): ZaReportReferencesJson {
  const all = [
    ...expressions.map((expression) => expression.references),
    ...(aggregationFormula === null ? [] : [referencesOf('aggregation', aggregationFormula)]),
  ];
  const unique = (values: readonly string[]): string[] => [...new Set(values)];
  return {
    tags: unique(all.flatMap((references) => references.tags)),
    lineCodes: unique(all.flatMap((references) => references.lineCodes)),
    accountCodes: unique(all.flatMap((references) => references.accountCodes)),
  };
}

interface LineNode {
  readonly rec: XmlRecord;
  readonly parent: LineNode | null;
  readonly children: LineNode[];
}

function collectLines(records: readonly XmlRecord[], parent: LineNode | null): LineNode[] {
  return records.map((rec) => {
    const node: LineNode = { rec, parent, children: [] };
    node.children.push(...collectLines(recordsOf(rec, 'children_ids'), node));
    return node;
  });
}

export function buildZaReport(source: string): ZaReportJson {
  const root = parseXml(source);
  const records = root.children.filter((c) => c.tag === 'record').map(recordOf);
  const report = records.find((rec) => rec.model === 'account.report');
  if (!report) throw new Error('no account.report record');

  let sequence = 0;
  const nextSequence = (): number => {
    sequence += 10;
    return sequence;
  };
  const reportSequence = nextSequence();

  const columns = recordsOf(report, 'column_ids').map((column) => ({
    xmlid: column.id,
    sequence: nextSequence(),
    name: translated(textOf(column, 'name')),
    expressionLabel: textOf(column, 'expression_label') ?? '',
    // account_report.py:1051: figure_type is required and defaults to monetary.
    figureType: 'monetary',
  }));

  const roots = collectLines(recordsOf(report, 'line_ids'), null);
  const nodes: LineNode[] = [];
  const visit = (node: LineNode): void => {
    nodes.push(node);
    for (const child of node.children) visit(child);
  };
  for (const node of roots) visit(node);

  const levelByXmlid = new Map<string, number>();
  const lines: ZaReportLineJson[] = [];
  for (const node of nodes) {
    const explicit = textOf(node.rec, 'hierarchy_level');
    const parentLevel = node.parent ? (levelByXmlid.get(node.parent.rec.id) ?? 1) : null;
    const hierarchyLevel =
      explicit !== null
        ? Number(explicit)
        : parentLevel === null
          ? 1
          : parentLevel + (parentLevel === 0 ? 3 : 2);
    levelByXmlid.set(node.rec.id, hierarchyLevel);

    const expressions = recordsOf(node.rec, 'expression_ids').map(
      (expression): ZaReportExpressionJson => {
        const engine = textOf(expression, 'engine') ?? '';
        const formula = textOf(expression, 'formula') ?? '';
        return {
          xmlid: expression.id,
          label: textOf(expression, 'label') ?? '',
          engine,
          formula,
          subformula: textOf(expression, 'subformula'),
          dateScope: textOf(expression, 'date_scope') ?? 'strict_range',
          carryoverTarget: textOf(expression, 'carryover_target'),
          references: referencesOf(engine, formula),
        };
      },
    );
    const aggregationFormula = textOf(node.rec, 'aggregation_formula');
    const hasAggregationExpression =
      aggregationFormula !== null ||
      expressions.some(
        (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
      );
    lines.push({
      xmlid: node.rec.id,
      code: textOf(node.rec, 'code'),
      name: translated(textOf(node.rec, 'name')),
      hierarchyLevel,
      parentXmlid: node.parent?.rec.id ?? null,
      sequence: nextSequence(),
      foldability:
        node.children.length > 0
          ? 'always_unfolded'
          : hasAggregationExpression
            ? 'never_unfolded'
            : 'always_unfolded',
      aggregationFormula,
      references: mergeReferences(expressions, aggregationFormula),
      expressions,
    });
  }

  const allowForeignVat = report.fields.get('allow_foreign_vat');
  return {
    xmlid: report.id,
    name: translated(textOf(report, 'name')),
    countryRef: refOf(report, 'country_id'),
    rootReportRef: refOf(report, 'root_report_id'),
    allowForeignVat: allowForeignVat?.kind === 'eval' && allowForeignVat.value === 'True',
    availabilityCondition: textOf(report, 'availability_condition') ?? '',
    sequence: reportSequence,
    columns,
    lines,
  };
}
