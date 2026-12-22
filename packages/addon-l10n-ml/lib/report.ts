import { ML_VAT_REPORT_COLUMNS, ML_VAT_REPORT_HEADER, ML_VAT_REPORT_LINES } from './report-data';
import type {
  MlReportColumn,
  MlReportEngine,
  MlReportExpression,
  MlReportExpressionSpec,
  MlReportFoldability,
  MlReportLine,
  MlReportLineSpec,
  MlReportReferences,
  MlTaxReport,
} from './report-types';

/** Odoo's XML loader auto_sequence starts at 10 and steps by 10. */
const SEQUENCE_START = 10;
const SEQUENCE_STEP = 10;

interface FlatLine {
  readonly spec: MlReportLineSpec;
  readonly parentXmlid: string | null;
  readonly hierarchyLevel: number;
}

/**
 * Builds the VAT report structure from the XML transcription in
 * `report-data.ts`, reproducing the values Odoo's XML loader and computes
 * derive from it:
 *
 * - `sequence`: the loader's auto_sequence counter shared by every record of
 *   the file that has a sequence field, in document order (report 10,
 *   columns 20-30, lines 40-230) (odoo/tools/convert.py:next_sequence).
 * - `hierarchyLevel`: `_compute_hierarchy_level` (account_report.py:468-475),
 *   root 1, then +3 below a level-0 parent and +2 otherwise.
 * - `foldability`: `_compute_foldability` (account_report.py:490-502) with no
 *   groupby in this report: children => always_unfolded, else an
 *   aggregation/external expression => never_unfolded, else always_unfolded.
 * - `references`: what each formula reads, following the engine code
 *   (`_get_tax_tags_domain`, account_account_tag.py:87-95; aggregation term
 *   details, account_report.py:969-992).
 *
 * Rendering, evaluation and the database rows are not modelled.
 */
export function buildMlVatReport(
  header = ML_VAT_REPORT_HEADER,
  columns = ML_VAT_REPORT_COLUMNS,
  lines = ML_VAT_REPORT_LINES,
): MlTaxReport {
  let sequence = SEQUENCE_START;
  const nextSequence = (): number => {
    const value = sequence;
    sequence += SEQUENCE_STEP;
    return value;
  };
  const reportSequence = nextSequence();
  const builtColumns: MlReportColumn[] = columns.map((column) => ({
    ...column,
    sequence: nextSequence(),
    figureType: 'monetary',
  }));
  const builtLines: MlReportLine[] = flattenLines(lines).map(
    ({ spec, parentXmlid, hierarchyLevel }) => ({
      xmlid: spec.xmlid,
      code: spec.code,
      name: spec.name,
      hierarchyLevel,
      parentXmlid,
      sequence: nextSequence(),
      foldability: foldability(spec),
      expressions: spec.expressions.map(buildExpression),
    }),
  );
  return {
    ...header,
    sequence: reportSequence,
    columns: builtColumns,
    lines: builtLines,
  };
}

/**
 * The Mali VAT report as built from
 * `l10n_ml/data/account_tax_report_data.xml`: one report, 2 columns,
 * 20 lines and 34 expressions.
 */
export const ML_VAT_REPORT: MlTaxReport = buildMlVatReport();

function flattenLines(lines: readonly MlReportLineSpec[]): readonly FlatLine[] {
  const flat: FlatLine[] = [];
  const visit = (
    specs: readonly MlReportLineSpec[],
    parentXmlid: string | null,
    parentLevel: number | null,
  ): void => {
    for (const spec of specs) {
      const hierarchyLevel = parentLevel === null ? 1 : parentLevel + (parentLevel === 0 ? 3 : 2);
      flat.push({ spec, parentXmlid, hierarchyLevel });
      if (spec.children) visit(spec.children, spec.xmlid, hierarchyLevel);
    }
  };
  visit(lines, null, null);
  return flat;
}

function foldability(line: MlReportLineSpec): MlReportFoldability {
  if (line.children && line.children.length > 0) return 'always_unfolded';
  const aggregates = line.expressions.some(
    ([, , engine]) => engine === 'aggregation' || engine === 'external',
  );
  return aggregates ? 'never_unfolded' : 'always_unfolded';
}

function buildExpression([
  xmlid,
  label,
  engine,
  formula,
  options = {},
]: MlReportExpressionSpec): MlReportExpression {
  return {
    xmlid,
    label,
    engine,
    formula,
    subformula: options.subformula ?? null,
    dateScope: options.dateScope ?? 'strict_range',
    carryoverTarget: options.carryoverTarget ?? null,
    references: referencesOf(engine, formula),
  };
}

function referencesOf(engine: MlReportEngine, formula: string): MlReportReferences {
  if (engine === 'tax_tags') {
    // Odoo searches the tag named formula.lstrip('-'); no other normalization.
    return { tags: [formula.replace(/^-+/, '')], lineCodes: [] };
  }
  if (engine === 'aggregation') {
    return { tags: [], lineCodes: aggregationLineCodes(formula) };
  }
  return { tags: [], lineCodes: [] };
}

/**
 * The line codes of an aggregation formula: Odoo removes whitespace and
 * parentheses, splits on `[-+/*]`, drops numeric terms and keeps the part
 * before the dot of every other term (account_report.py:981-985).
 */
function aggregationLineCodes(formula: string): readonly string[] {
  const codes = new Set<string>();
  for (const term of formula.replace(/[\s()]/g, '').split(/[-+/*]/)) {
    if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
    codes.add(term.split('.')[0]!);
  }
  return [...codes];
}
