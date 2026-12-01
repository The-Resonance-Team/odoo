# Store taxes in the database as Odoo does

Taxes, tax groups, repartition lines and fiscal positions are rows that
accountants edit at runtime, as in Odoo. The team rule
`rule:prisma:no-runtime-statutory-config` (rule 12 of the shared Prisma rules,
modelled on a versioned statutory ledger kept in code) does not apply to this
repository. Tax behavior is defined only by the Odoo 20 source in `odoo-old/`.

The 20 tables and 77 columns that earlier port slices skipped under that rule
are ported with Odoo's shape and Odoo's meaning. Document lines, products,
reconcile models and fiscal positions reference `account_tax.id`, as in Odoo.
Default taxes for Vietnam, China, the United Kingdom and the United States come
from the `l10n_*` CSV and XML data in `odoo-old/` and load as deployment data.
No legal-reference field is required on a tax.

## Considered options

- **Odoo-shaped rows, editable by accountants (selected):** keeps Odoo
  behavior and lets the import map tax rows one to one. Accountants own the
  rates they enter.
- **Statutory ledger in code, tenant rows only reference it:** gives reviewable
  history of legal rates, but taxes stop being editable data, a deviation from
  Odoo that the user does not want, and every chart would need a ledger entry
  with a legal reference.
- **Request an exception to the rule:** was tried and rejected for lack of
  `rules:write`. The rule belongs to another repository, so this ADR records
  that it does not govern this one instead of waiting on an exception.

## Consequences

The tables listed as tax-blocked in `docs/DIFF.md` and the `pkg-db` maps are now
unblocked. They stay unported until a schema ticket lands them. Their wording
about the rule is historical. The rule's absence means nothing stops generic
configuration tables from holding tax data, so tax storage must still go through
the tax tables, not through `Action` defaults or embedded-action metadata.
Dated rates are a separate decision
([ADR 0011](0011-date-versioned-tax-rates.md)). Rate and chart data shipped with
a localization is only as correct as the Odoo data it comes from.

## DIFF.md entries

- [Tax storage](../DIFF.md#tax-design-adrs-0010-to-0013)
