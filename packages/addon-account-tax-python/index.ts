// Public entry point: pure ports of Odoo 20 account_tax_python account.tax
// formula behavior (formula decoding, product/uom field collection and safe
// formula evaluation). The AST engine is pkg-tax's formula entry; this package
// adds the account.tax layer. Implementation lives in lib/ and is private
// (packages/README.md). docs/diff/account-tax-python.md maps every method to
// ported, gap or out of scope.

export type {
  CodeTaxFields,
  FormulaFieldDefinition,
  FormulaFieldLookup,
  TaxFormulaDecodedInfoResult,
  TaxFormulaEvaluationInput,
  TaxFormulaEvaluationResult,
  TaxFormulaInput,
} from './lib/tax-formula';
export {
  checkAmountTypeCodeFormula,
  checkAndNormalizeFormula,
  evalTaxAmountFixedAmount,
  evalTaxAmountFormula,
  evalTaxesComputationPrepareProductFields,
  evalTaxesComputationPrepareProductUomFields,
  fieldPredicate,
  formulaDecodedInfo,
  isFieldSerializable,
  TaxFormulaContextError,
} from './lib/tax-formula';

export type {
  FormulaDecodedInfo,
  FormulaError,
  FormulaFieldMap,
  FormulaFieldPredicate,
  FormulaFieldValue,
  FormulaModel,
  PyValue,
} from '@odoo/pkg-tax/formula';
