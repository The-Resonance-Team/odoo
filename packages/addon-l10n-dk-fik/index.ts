/**
 * Public Denmark FIK localization entry point: creditor-number derivation and
 * validation, and FIK payment references. Implementation is private under
 * lib/ (packages/README.md). docs/diff/l10n-dk-fik.md maps every Odoo method to
 * ported, gap or out of scope.
 */
export {
  FIK_CREDITOR_NUMBER_ERROR,
  FIK_CREDITOR_NUMBER_LENGTH,
  FIK_CREDITOR_NUMBER_PLACEHOLDER,
  checkFikCreditorNumber,
  computeFikCreditorNumber,
  fikCreditorNumber,
} from './lib/creditor';
export {
  FIK_REFERENCE_MODELS,
  FIK_REFERENCE_MODEL_FALLBACK,
  FIK_REFERENCE_MODEL_NAMES,
  isFikReferenceModel,
} from './lib/models';
export type { FikReferenceModel, FikReferenceModelInfo } from './lib/models';
export { FikReferenceError, fikInvoiceReference } from './lib/reference';
export type { FikInvoiceReferenceInput } from './lib/reference';
