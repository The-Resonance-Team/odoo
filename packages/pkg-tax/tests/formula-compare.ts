// Comparison of the formula check vectors (scripts/capture-formula-check.py) with the port. Exact: the
// decision, the error code with its `node`, `name` or `field` parameter, the normalized text and the
// sorted field lists. Messages are translated in Odoo and never compared.
import {
  checkFormula,
  checkFormulaAst,
  normalizeFormula,
  type FormulaError,
  type FormulaFieldPredicate,
  type FormulaModel,
} from '../formula';

export type OdooError = { code: string; params: Record<string, string> };
export type DecodedInfo = {
  jsFormula: string;
  pyFormula: string;
  productFields: string[];
  productUomFields: string[];
};
type Fields = Record<FormulaModel, string[]>;

export type FormulaCheckCase = {
  id: string;
  source: 'pinned' | 'corpus';
  formula: string;
  check:
    | {
        ok: true;
        normalized: string;
        productFields: string[];
        productUomFields: string[];
        info?: DecodedInfo;
      }
    | { ok: false; error: OdooError };
  checkAst: { ok: true } | { ok: false; error: OdooError };
  normalize:
    | { ok: true; normalized: string; accessedFields: Fields }
    | { ok: false; error: OdooError };
};

export type FormulaCheckFile = {
  version: number;
  scope: string;
  kind: string;
  oracle: {
    odoo: string;
    commit: string;
    modules: string[];
    demoData: boolean;
    dockerImageId: string;
    imageInputsSha256: string;
  };
  generator: { name: string; seed: number; cases: number; rng: { corpusCases: number } };
  fieldTable: Record<FormulaModel, Record<string, boolean>>;
  cases: FormulaCheckCase[];
};

/** Odoo's `is_field_serializable`, answered from the table the capture recorded for every field read. */
export function predicateOf(table: FormulaCheckFile['fieldTable']): FormulaFieldPredicate {
  return (model, field) => {
    const answer = table[model][field];
    if (answer === undefined)
      throw new Error(`field ${model}.${field} is not in the captured table`);
    return answer;
  };
}

function compareError(
  label: string,
  actual: FormulaError,
  expected: OdooError,
  ambiguous: boolean,
): string[] {
  const problems: string[] = [];
  if (actual.code !== expected.code)
    problems.push(`${label}: code ${actual.code}, Odoo ${expected.code}`);
  for (const [name, value] of Object.entries(expected.params)) {
    // Odoo reports the first inaccessible field in set order, which depends on string hashes.
    if (ambiguous && name === 'field') continue;
    if (actual.params[name] !== value)
      problems.push(`${label}: ${name} ${actual.params[name]}, Odoo ${value}`);
  }
  return problems;
}

const same = (a: string[], b: string[]): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The differences between the port and Odoo for one case (empty when equal). */
export function compareFormulaCase(
  c: FormulaCheckCase,
  table: FormulaCheckFile['fieldTable'],
): string[] {
  const problems: string[] = [];
  const read = c.normalize.ok
    ? FORMULA_MODELS.flatMap((m) =>
        c.normalize.ok ? c.normalize.accessedFields[m].map((f) => [m, f] as const) : [],
      )
    : [];
  const ambiguous = read.filter(([m, f]) => table[m][f] === false).length > 1;

  const check = checkFormula(c.formula, { fieldPredicate: predicateOf(table) });
  if (c.check.ok !== check.ok) {
    problems.push(
      `check: ${check.ok ? 'accepted' : `rejected ${check.error.code}`}, Odoo ${c.check.ok ? 'accepted' : c.check.error.code}`,
    );
  } else if (check.ok && c.check.ok) {
    if (check.normalized !== c.check.normalized)
      problems.push(
        `check: normalized ${JSON.stringify(check.normalized)}, Odoo ${JSON.stringify(c.check.normalized)}`,
      );
    if (!same(check.info.productFields, c.check.productFields))
      problems.push('check: product fields');
    if (!same(check.info.productUomFields, c.check.productUomFields))
      problems.push('check: uom fields');
    const info = c.check.info;
    if (
      info &&
      !(
        check.info.jsFormula === info.jsFormula &&
        check.info.pyFormula === info.pyFormula &&
        same(check.info.productFields, info.productFields) &&
        same(check.info.productUomFields, info.productUomFields)
      )
    ) {
      problems.push('check: decoded info');
    }
  } else if (!check.ok && !c.check.ok) {
    problems.push(...compareError('check', check.error, c.check.error, ambiguous));
  }

  const ast = checkFormulaAst(c.formula);
  if (c.checkAst.ok !== ast.ok) {
    problems.push(
      `checkAst: ${ast.ok ? 'accepted' : `rejected ${ast.error.code}`}, Odoo ${c.checkAst.ok ? 'accepted' : c.checkAst.error.code}`,
    );
  } else if (!ast.ok && !c.checkAst.ok) {
    problems.push(...compareError('checkAst', ast.error, c.checkAst.error, false));
  }

  const normalized = normalizeFormula(c.formula);
  if (c.normalize.ok !== normalized.ok) {
    problems.push(
      `normalize: ${normalized.ok ? 'accepted' : `rejected ${normalized.error.code}`}, Odoo ${c.normalize.ok ? 'accepted' : c.normalize.error.code}`,
    );
  } else if (normalized.ok && c.normalize.ok) {
    if (normalized.normalized !== c.normalize.normalized)
      problems.push(
        `normalize: ${JSON.stringify(normalized.normalized)}, Odoo ${JSON.stringify(c.normalize.normalized)}`,
      );
    for (const model of FORMULA_MODELS) {
      if (!same(normalized.accessedFields[model], c.normalize.accessedFields[model]))
        problems.push(`normalize: ${model} fields`);
    }
  } else if (!normalized.ok && !c.normalize.ok) {
    problems.push(...compareError('normalize', normalized.error, c.normalize.error, false));
  }
  return problems;
}

const FORMULA_MODELS: FormulaModel[] = ['product.product', 'uom.uom'];
