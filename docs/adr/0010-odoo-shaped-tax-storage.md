# Store taxes in the database as Odoo does

Taxes, tax groups, repartition lines and fiscal positions are rows that
accountants edit at runtime, as in Odoo. The team rule
`rule:prisma:no-runtime-statutory-config` (rule 12 of the shared Prisma rules,
modelled on a versioned statutory ledger kept in code) does not apply to this
repository. Tax behavior is defined only by the Odoo 20 source in `odoo-old/`.

The tax owner tables, dependent join tables, and selected addon sidecars are stored through `t15_website_event_booth_sale_exhibitor__account_tax` and `t15_website_event_booth_sale_exhibitor__account_tax_columns` migrations. Document lines, products,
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

The earlier tax-blocked status was a slice-time deferral and has been superseded for the owner tables, dependent joins, and selected addon sidecars now stored by `t15_website_event_booth_sale_exhibitor__account_tax` and `t15_website_event_booth_sale_exhibitor__account_tax_columns`. This is storage only: import, default-data loading, tax computation, and database-backed document workflows remain separate work. See the [focused tax ledger](../diff/tax.md) and [tax storage map](../../packages/pkg-db/docs/schema-tax-map.md) for current coverage. The rule's absence does not permit generic configuration tables to hold tax data; use the tax tables, not `Action` defaults or embedded-action metadata. Dated rates are a separate decision ([ADR 0011](0011-date-versioned-tax-rates.md)). Rate and chart data shipped with a localization is only as correct as the Odoo data it comes from.

## DIFF.md entries

- [Tax storage](../diff/tax.md#tax-design-adrs-0010-to-0013)
