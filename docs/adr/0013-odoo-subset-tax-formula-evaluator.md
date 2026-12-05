# Evaluate the supported Odoo tax-formula subset in TypeScript

Implement a restricted TypeScript parser, validator, and evaluator for Odoo's `account_tax_python` formula subset rather than executing arbitrary user code or dropping existing formulas. The `packages/pkg-tax/formula.ts` entry point and Python-captured vectors implement and test this choice; resource limits are intentional additions, while Odoo's JavaScript path and production UI/service integration remain unverified.

## Considered options

- **Restricted TypeScript evaluator (selected):** retains supported formulas without running arbitrary Python or JavaScript.
- **Sandbox arbitrary code:** adds attack surface and exceeds Odoo's supported expression subset.
- **Drop formulas:** loses existing tax configuration.

## Consequences

Formula syntax and evaluation remain part of the stored-data contract. Widening the accepted subset requires a new decision and differential tests.

## Compatibility ledger

See [the formula entry](../diff/tax.md#tax-design-adrs-0010-to-0013).
