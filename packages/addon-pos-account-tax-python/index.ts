// Public entry point: pure ports of Odoo 20 pos_account_tax_python behavior.
// The addon bridges account_tax_python and point_of_sale so python-formula taxes
// can be evaluated in POS. Implementation lives in lib/ and is private
// (packages/README.md). ORM wiring, POS assets/JS and the frontend formula
// helper are not ported; docs/diff/pos-account-tax-python.md maps every method
// to ported, gap or out of scope.

export {
  POS_TAX_PYTHON_LOADED_FIELD,
  posTaxPythonLoadedFields,
} from './lib/pos-tax-python';
