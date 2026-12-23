/**
 * Public entry point: the pure POS data contract of Odoo 20's
 * `l10n_account_withholding_tax_pos`: the extra `account.tax` field loaded for
 * the Point of Sale and its Boolean reader. Implementation is private under
 * lib/ (packages/README.md). ORM data loading, assets and translations are out
 * of scope.
 */
export {
  POS_WITHHOLDING_TAX_FIELD,
  isWithholdingTax,
  posTaxDataFields,
} from './lib/pos-tax-fields';
export type { PosTaxData } from './lib/pos-tax-fields';
