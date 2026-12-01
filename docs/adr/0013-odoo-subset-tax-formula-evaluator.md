# One TypeScript evaluator for Odoo's tax formula subset

Odoo's `account_tax_python` addon lets accountants write a formula for a tax.
Odoo restricts formulas to a small expression subset, checked by
`account_tax_python/tools/formula_utils.py` and evaluated in both Python and
JavaScript. The rewrite keeps exactly that subset, so every existing formula
runs unchanged, and implements one evaluator in TypeScript that the server and
the browser both use. No arbitrary Python or JavaScript runs.

On save, a formula is validated with the ported `formula_utils` rules plus a
maximum length. Evaluation has a time limit. The subset (per
`formula_utils.py`): numeric constants and `None`, the names `price_unit`,
`quantity`, `base`, `product` and `uom`, field access on `product` and `uom`,
the functions `min` and `max`, and the operators `+ - * /`, `and or`,
comparisons and unary plus and minus.

## Considered options

- **Port the Odoo subset to one TypeScript evaluator (selected):** formulas
  migrate unchanged, and server and browser cannot drift.
- **Run user-written code in a sandbox:** the user's original wish for Python
  with a parallel JavaScript path is met by the safe subset, since Odoo itself
  does not run more than that. A general sandbox adds attack surface for no
  extra formula.
- **Drop formulas:** loses Odoo data that already uses them.

## Consequences

Formula text becomes stored data that the evaluator must keep reading. Widening
the subset later is a new decision. Python and JavaScript division, `None`
handling, and number formatting must match Odoo's results, which needs
differential tests. These are not written. Odoo's own tests in
`account_tax_python/tests/` are the starting oracle. The Odoo JavaScript
evaluation path was not read for this ADR, so its behavior is unverified.

## DIFF.md entries

- [Tax formulas](../DIFF.md#tax-design-adrs-0010-to-0013)
