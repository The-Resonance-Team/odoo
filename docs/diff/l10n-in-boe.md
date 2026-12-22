# Indian Bill of Entry behavior

## Scope

Odoo 20 `l10n_in_boe` is the Indian Bill of Entry (BOE) bridge on top of
`l10n_in` and `stock_landed_costs`. Its Python is two small files:
`models/account_move.py` (22 lines, the wizard action) and
`wizard/l10n_in_boe_wizard.py` (309 lines, the wizard, the line model and the
BOE bill, landed cost and valuation creation). The rest is presentation and
integration: views, security and translations.

The rewrite lives in `packages/addon-l10n-in-boe`: one root entry point,
`index.ts`, with the implementation private under `lib/` (move decisions,
domains, currency rate, line values, line amounts, submit values and the
custom-duty product). Tests import only the root file. The package imports
`@odoo/pkg-currency` (`floatRound`, currency rates) and `@odoo/pkg-tax`
(`computeAll`) and no addon, so it has no addon tier in
`.dependency-cruiser.cjs`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_in_boe/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure body is in the package and unit-tested; it does not
mean the ORM wiring, the stock valuation engine or the translation around it
is ported. Inputs are plain data interfaces that mirror the Odoo fields
(`lib/types.ts`), and Odoo `False` becomes null or an empty array.

## Method mapping

### `account.move` (`models/account_move.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `action_l10n_in_open_boe_wizard` | `7-21` | `boeWizardAction` | **Ported**: the window action and its context, prefilled from the first selected move with a shipping bill number, all move ids kept. Evidence `tests/move.test.ts`. The translated action name is the English source string. |
| Button visibility | `views/account_move_views.xml:24-28` | `isBoeEligible` | **Ported** as the negated `invisible` condition: vendor bill, posted, Overseas GST treatment. Evidence `tests/move.test.ts`. The server action record (`views:5-18`) is out of scope. |

### `l10n_in.boe.wizard` (`wizard/l10n_in_boe_wizard.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields (`move_ids`, currencies, picking, lines, shipping bill, totals) | `20-55` | none | **Out of scope**: ORM fields, computes and storage. Their values are inputs of the ported functions; the two field domains are ported below. |
| `default_get` | `10-18` | `checkValidBoeMoves` | **Ported** as the validation decision. Reading the context and returning defaults is ORM. |
| `_compute_move_defaults` | `57-62` | `moveDefaults` | **Ported**: company currency, document currency and source partner from the moves. Odoo assigns a recordset to a Many2one (singleton required); the caller validates first, and this reads the first move. Evidence `tests/move.test.ts`. |
| `_compute_picking_ids` | `64-71` | `selectValidPickingIds` | **Ported**: the done incoming transfers of the purchase orders behind the bills' invoice lines. Evidence `tests/move.test.ts`. The ORM ordering of `purchase_order.picking_ids` is not modelled. |
| `_compute_invoice_currency_rate` | `73-81` | `invoiceCurrencyRate` | **Ported** through `res.currency._get_conversion_rate` (`res_currency.py:348-357`) on @odoo/pkg-currency rate rows: shipping bill date or `fields.Date.today`, root company, equal currencies give 1. Evidence `tests/currency-rate.test.ts`. Loading the rates is the caller's. |
| `_compute_amount` | `83-88` | `wizardTotals` | **Ported**: the two sums in line order and their total. Evidence `tests/line-values.test.ts`. |
| `_compute_line_ids` | `90-130` | `computeBoeLineValues` | **Ported**: bill unit price (`price_subtotal / quantity`, 2-digit `float_round`), the average over the purchase line's bill lines with the purchase price fallback, `unit_price * quantity / rate` (0 without rate), and the preserved custom duty and tax ids by stock move (origin id first). Evidence `tests/line-values.test.ts`, including the Odoo flow vector. The `Command.clear/create/set` wrapper is not part of the value list. |
| `_check_move_ids` constraint | `132-136` | `checkValidBoeMoves` | **Ported** as the same check; the constraint trigger is ORM. |
| `action_on_submit_boe` cost guard | `141-147` | `checkCostMethods` | **Ported**: FIFO or average only, with Odoo's two-line message. Evidence `tests/submit.test.ts`. |
| `action_on_submit_boe` custom duty product and account | `149-150,265-283` | `customDutyProductValues`, `CUSTOM_DUTY_PRODUCT_XMLID` | **Gap**: finding or creating the product, registering its xmlid and resolving the expense account are ORM. The create values are ported. Evidence `tests/submit.test.ts`. |
| `action_on_submit_boe` tax grouping | `152-158` | `groupBoeTaxes` | **Ported**: one group per tax set, amount assessable + duty, assessable total. Evidence `tests/submit.test.ts`. |
| `action_on_submit_boe` BOE invoice lines | `160-183` | `buildBoeInvoiceLineValues` | **Ported**: one landed-cost line per tax group, then the negative assessable-value deduction line when the total is non-zero. Evidence `tests/submit.test.ts`. |
| `action_on_submit_boe` BOE bill | `185-196` | `buildBoeBillValues`, `shippingBillValues` | **Ported** as values: vendor bill, shipping date or today, shipping number as ref, the invoice lines and the shipping fields. The `create` is out of scope. Evidence `tests/submit.test.ts`. |
| `action_on_submit_boe` landed cost | `198-208` | `buildBoeLandedCostValues` | **Ported** as values: BOE bill, transfers, one cost line with the `equal` split fallback and the custom duty total. The sudo create and cost-line read are out of scope. Evidence `tests/submit.test.ts`. |
| `action_on_submit_boe` valuation adjustment lines | `210-228` | `buildValuationAdjustmentLines` | **Ported** as values: lines with a stock move and non-zero duty, move quantity, assessable former cost, duty as additional landed cost; no lines means no write. The write and the valuation engine are out of scope. Evidence `tests/submit.test.ts`. |
| `action_on_submit_boe` original bill write | `230-234` | `shippingBillValues` | **Ported** as values; the write is out of scope. |
| `action_on_submit_boe` message and return | `236-241` | none | **Out of scope**: HTML link, message log and records action. |
| `_check_valid_boe_moves` | `244-263` | `checkValidBoeMoves` | **Ported**: same company, vendor (commercial partner), currency, and posted vendor bill with Overseas GST treatment, returning the first UserError message in Odoo order. Evidence `tests/move.test.ts`. |
| `_get_l10n_in_find_or_create_custom_duty_product` | `265-283` | `customDutyProductValues` | **Gap**: the xmlid lookup and sudo create are ORM; the product values are ported. Evidence `tests/submit.test.ts`. |

### `l10n_in.boe.wizard.line` (`wizard/l10n_in_boe_wizard.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Line fields | `286-300` | none | **Out of scope**: ORM fields and the related quantity/currency. The `tax_ids` domain is ported below. |
| `_compute_amounts` | `301-309` | `computeLineAmounts` | **Ported**: taxable amount assessable + duty; `compute_all` total_included - total_excluded through @odoo/pkg-tax, or 0 without taxes or a zero taxable amount. Evidence `tests/line-amounts.test.ts`, including the Odoo flow vector (18% on 2500 is 450). The `product` argument of `compute_all` only feeds `code` taxes and is not modelled. |

### Domains, views and data

| Odoo 20 declaration | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `picking_ids` domain | `wizard:37` | `pickingDomain` | **Ported**: done, incoming, commercial partner. Evidence `tests/move.test.ts`. |
| Line `tax_ids` domain | `wizard:296` | `PURCHASE_TAX_DOMAIN` | **Ported**. Evidence `tests/move.test.ts`. |
| Wizard form | `wizard/l10n_in_boe_wizard.xml` | none | **Out of scope**: form layout, buttons and widget options. |
| Access rules, translations | `security/ir.access.csv`, `i18n/` | none | **Out of scope**: the authorization layer owns access rules. |

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-in-boe/tests/`, transcribed
from `l10n_in_boe/tests/test_l10n_in_boe_flow.py` where Odoo has a vector: the
assessable value 2000 of a 10 x 200 receipt at rate 1, the 18% IGST line of
2500 giving 450 tax, the 2500 and -2000 BOE invoice lines, and the valuation
line with former cost 2000 and additional landed cost 500. The other cases
(checks, action context, domains, picking selection, currency date selection,
rate division and averaging, preserved values, grouping and product values)
are read from the Odoo methods.

Unknown or not implemented:

- ORM fields, computes, store, constraints, onchange and recordset iteration;
  the wizard, bill and landed-cost records are never created.
- The `stock_landed_costs` valuation engine (cost allocation, FIFO/AVCO
  revaluation) and posting of the BOE bill.
- Finding or creating the custom duty product, its xmlid registration and its
  expense account.
- Product-specific `code` taxes in `compute_all`, and the exact recordset
  order of the tax groups beyond first-seen input order.
- Currency rate data, company and user context, translations, views, reports
  and access rules.

Evidence: `odoo-old/addons/l10n_in_boe/`,
`odoo-old/odoo/addons/base/models/res_currency.py`,
`odoo-old/addons/account/models/account_tax.py`, and the tests under
`packages/addon-l10n-in-boe/tests/`.
