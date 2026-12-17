# account_tax_python

Pure `account_tax_python` behavior lives in
`packages/addon-account-tax-python/lib/` and is exported from
`@odoo/addon-account-tax-python`. The AST engine it builds on (rewriter,
validator, unparse and evaluation) is `pkg-tax`'s `formula` entry, recorded in
[Tax storage and behavior](tax.md). Odoo references are to the pinned `odoo-old`
20.0 checkout at commit `67611077d3ee`.

"Verified against source" means the unit tests assert the behavior derived from
the cited source; it is not a differential claim against a running Odoo.

## Scope

`addons/account_tax_python/models/account_tax.py` (120 lines) and
`addons/account_tax_python/tools/formula_utils.py` (165 lines). The fields and
their storage, the ORM compute wiring, views, the JavaScript mirror and
`expr_eval`'s own implementation are out of scope; `pkg-tax` owns the AST
engine.

## Method mapping

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Custom formula tax fields | `amount_type` selection add, `formula`, `formula_decoded_info` (`models/account_tax.py:15-28`) | `TaxFormulaInput` carries `amountType` and `formula`; `formulaDecodedInfo` returns the decoded value | Out of scope for field storage and the ORM compute; the decoded value is Ported. |
| Formula constraint | `_check_amount_type_code_formula` (`:30-34`) | `checkAndNormalizeFormula` with the caller's `fieldPredicate` | Ported: only an `amount_type == 'code'` tax is checked, and an invalid formula is a typed error. Evidence: `tests/tax-formula.test.ts`. |
| Product field collection | `_eval_taxes_computation_prepare_product_fields` (`:36-41`) | `evalTaxesComputationPrepareProductFields` | Ported: the super set plus every code tax's `product_fields`. Evidence: `tests/tax-formula.test.ts`. |
| Product UoM field collection | `_eval_taxes_computation_prepare_product_uom_fields` (`:43-48`) | `evalTaxesComputationPrepareProductUomFields` | Ported: the same union over `product_uom_fields`. Evidence: `tests/tax-formula.test.ts`. |
| Decoded info compute | `_compute_formula_decoded_info` (`:50-64`) | `formulaDecodedInfo` | Ported for the value: a non-code tax has `null`, a code tax has `js_formula` equal to `py_formula` and the two field lists. Evidence: `tests/tax-formula.test.ts`, after `test_formula` (`tests/test_taxes_computation.py:13`). |
| Normalize and check | `_check_and_normalize_formula` (`:66-83`), nested `is_field_serializable` (`:72-75`) | `checkAndNormalizeFormula`, `isFieldSerializable`, `fieldPredicate`; the AST work is `pkg-tax`'s `checkFormula` | Ported: `(formula or '0.0').strip()`, normalize with the predicate, validate the result. Evidence: `tests/tax-formula.test.ts`, after `test_invalid_formula` (`:143`). |
| Formula evaluation | `_eval_tax_amount_formula` (`:85-114`) | `evalTaxAmountFormula` | Ported: the formula is checked again, the context is `price_unit`, `quantity`, `product`, `uom` and `base`, accessed fields must exist in the dicts, the context must be JSON-primitive, and a `ZeroDivisionError` is `0.0`. Evidence: `tests/tax-formula.test.ts`, after `test_formula` (`:13`). |
| Fixed tax dispatch | `_eval_tax_amount_fixed_amount` (`:116-120`) | `evalTaxAmountFixedAmount` | Ported for the dispatch: a code tax evaluates the formula, every other type delegates to the supplied `super()` amount. The `account` fixed amount itself is out of scope. Evidence: `tests/tax-formula.test.ts`. |
| `check_formula` | `tools/formula_utils.py:120-137` | `pkg-tax` `checkFormulaAst`/`checkFormula` | Ported in `pkg-tax` ([tax.md](tax.md)); this package composes it. Evidence: `packages/pkg-tax/tests/formula-check-vectors.test.ts`. |
| `normalize_formula` and the rewriter/validator | `tools/formula_utils.py:25-61,64-118,139-165` | `pkg-tax` `normalizeFormula`, `ProductUomFieldRewriter`, validator | Ported in `pkg-tax`; this package supplies the field predicate. Evidence: `packages/pkg-tax/tests/formula-normalize.test.ts`, `formula-validator.test.ts`. |
| JavaScript tax helper | `static/src/helpers/account_tax.js` | none | Out of scope. |

## Unknown

- The JavaScript mirror is not executed, so Python/JavaScript agreement is
  untested (Odoo's `_run_js_tests`).
- `expr_eval`'s complete safe-eval behavior is `pkg-tax`'s evaluator; only its
  limits and recorded vectors cover it.
- A code tax whose `formula_decoded_info` has not been computed: Odoo indexes
  `None` and raises `TypeError`; the port treats an absent field list as empty.
- Non-scalar product field values: `pkg-tax` supports integer, float and
  monetary fields, and rejects any other type as `unsupported_field_type`.
  Odoo reads the type from the model, so date, selection or JSON fields are
  untested here.

## Intentional differences

- The field predicate receives a caller-supplied schema lookup instead of
  reading `self.env[model]._fields`; the package has no ORM.
- Failures are typed results (`FormulaError`) or thrown JavaScript errors, not
  Odoo `ValidationError`/`AssertionError`.