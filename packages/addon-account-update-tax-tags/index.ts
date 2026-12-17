// Public entry point: pure ports of Odoo 20 account_update_tax_tags wizard
// decisions (date_from compute, lock-date warning, shared child-tax refusal
// and the repartition document type the tag-update SQL selects). The SQL
// update, the ORM writes and the wizard model are not ported. Implementation
// lives in lib/ and is private (packages/README.md).
// docs/diff/account-update-tax-tags.md maps every method to ported, gap or out of scope.

export type {
  BaseLineDocumentTypeInput,
  DateFromInput,
  RepartitionDocumentType,
  TaxTypeUse,
  TaxWithChildren,
} from './lib/tax-tag-update';
export {
  addDays,
  baseLineTaxIds,
  checkChildrenTaxesNotShared,
  computeDateFrom,
  computeDisplayLockDateWarning,
  effectiveMoveType,
  selectBaseLineDocumentType,
  SharedChildTaxError,
} from './lib/tax-tag-update';
