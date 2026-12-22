# Italy Declaration of Intent (l10n_it_edi_doi)

## Scope

Odoo 20 `l10n_it_edi_doi` adds the Italian *Dichiarazione di Intento* to
e-invoicing: a declaration record with a protocol number, a validity period
and a threshold; a special 0% exempt sale tax and fiscal position; links from
sale orders and invoices; and threshold/validity warnings on both documents.

The rewrite adds `packages/addon-l10n-it-edi-doi`: one root entry point,
`packages/addon-l10n-it-edi-doi/index.ts`, with `lib/` private. Tests import
only that root file. The package depends on `@odoo/pkg-currency` (Odoo's
`compare_amounts` and float rounding). It imports no other addon, so no addon
tier is declared in `.dependency-cruiser.cjs`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_it_edi_doi/` and `addons/account/`). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-l10n-it-edi-doi` and unit-tested; it
does not mean the ORM pipeline, the stored fields, the views, the report
templates or the CSV loading around it are ported. Recordset iteration is the
caller's: each function decides one document or declaration. Translated
strings are returned in their English source form.

## Method mapping

### `l10n_it_edi_doi.declaration_of_intent` (`models/declaration_of_intent.py`)

| Odoo 20 method or value | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| fields, help texts, `_protocol_number_unique`, `_threshold_positive` | `10-144` | none | **Out of scope**: storage and SQL constraints (schema ledger). The selection values are `DOI_STATES`. |
| `_compute_display_name` | `146-149` | `declarationDisplayName` | **Ported**, in `lib/declaration.ts`; `tests/declaration.test.ts`. |
| `_compute_invoiced` | `151-157` | `computeInvoiced` | **Ported**: posted documents only. |
| `_compute_not_yet_invoiced` | `159-165` | `computeNotYetInvoiced` | **Ported**: confirmed sale orders only. |
| `_compute_remaining` | `167-170` | `computeRemaining` | **Ported**. |
| `_build_threshold_warning_message` | `172-193` | `buildThresholdWarningMessage` | **Ported** with `formatLang` injected as `formatAmount`; the decision uses `@odoo/pkg-currency` `compareCurrencyAmounts`. Expected strings come from `tests/test_amounts_and_warnings.py`. |
| `_get_validity_errors` | `195-212` | `getValidityErrors` | **Ported**, in `lib/validity.ts`; a missing company/partner/currency renders `False` like `str(False)`. |
| `_get_validity_warnings` | `214-235` | `getValidityWarnings` | **Ported**, including the `only_blocking`, `sales_order` and invoiced-amount branches and the declaration-currency rounding. |
| `_fetch_valid_declaration_of_intent` | `237-251` | `validDeclarationDomain` | **Ported** as the search domain (seven leaves, in order); the search and its `limit=1` are the caller's. |
| `_unlink_except_linked_to_document` | `253-256` | `declarationLinkedUnlinkError` | **Ported** as the decision; the `UserError` raise is the caller's. |
| `action_validate` | `258-262` | `nextDeclarationState('validate', state)` | **Ported**, in `lib/state.ts`. |
| `action_reset_to_draft` | `264-268` | `nextDeclarationState('resetToDraft', state)` | **Ported**. |
| `action_reactivate` | `270-274` | `nextDeclarationState('reactivate', state)` | **Ported**. |
| `action_revoke` | `276-279` | `nextDeclarationState('revoke', state)` | **Ported**. |
| `action_terminate` | `281-285` | `nextDeclarationState('terminate', state)` | **Ported**. |
| `action_open_sale_order_ids` | `287-299` | `declarationSaleOrdersAction` | **Ported** as the window-action payload in `lib/actions.ts`; the `env.ref` view ids are inputs. |
| `action_open_invoice_ids` | `301-313` | `declarationInvoicesAction` | **Ported** likewise. |

### `account.move` (`models/account_move.py`)

| Odoo 20 method or value | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| the five `l10n_it_edi_doi_*` fields | `10-40` | none | **Out of scope**: storage (schema ledger). |
| `_compute_l10n_it_edi_doi_date` | `42-45` | `moveDoiDate` | **Ported**, in `lib/move.ts`; `context_today` is an input. |
| `_compute_l10n_it_edi_doi_use` | `47-54` | `moveDoiUse` | **Ported**; `SALE_MOVE_TYPES` is `get_sale_types` (`account_move.py:7397-7398`). |
| `_compute_l10n_it_edi_doi_id` | `56-74` | `selectDeclaration` | **Ported** as the selection decision shared with `sale.order`; the validity call and the fetched record are inputs. |
| `_compute_l10n_it_edi_doi_amount` | `76-96` | `moveDoiAmount` | **Ported**; `direction_sign` is `moveDirectionSign` (`account_move.py:1196-1201`). |
| `_compute_l10n_it_edi_doi_warning` | `98-143` | `moveDoiWarning` | **Ported** in `lib/warnings.ts`, including the posting replay on linked sale orders; UoM conversion is injected as `convertQuantity` and money formatting as `formatAmount`. |
| `_compute_fiscal_position_id` | `145-151` | `declarationFiscalPosition` | **Ported**. |
| `copy_data` | `153-164` | `copyDeclarationValues` | **Ported** as the removal decision in `lib/copy.ts`. |
| `_check_l10n_it_edi_doi_id` | `166-173` | `getValidityErrors` | **Ported** (the constraint body is the error list); the `UserError` raise is the caller's. |
| `_post` | `175-200` | `movePostErrors` | **Ported** as the collected error list; the raise is the caller's. |
| `action_open_declaration_of_intent` | `202-210` | `documentDeclarationAction` | **Ported** as the window-action payload. |

### `sale.order` (`models/sale_order.py`)

| Odoo 20 method or value | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| the five `l10n_it_edi_doi_*` fields | `10-40` | none | **Out of scope**: storage. |
| `_compute_l10n_it_edi_doi_date` | `42-45` | `saleOrderDoiDate` | **Ported**, in `lib/sale-order.ts`. |
| `_compute_l10n_it_edi_doi_use` | `47-51` | `saleOrderDoiUse` | **Ported**. |
| `_compute_l10n_it_edi_doi_id` | `53-71` | `selectDeclaration` | **Ported** (same decision as the move; `sales_order=True` is the caller's validity input). |
| `_compute_l10n_it_edi_doi_not_yet_invoiced` | `73-77` | `saleOrderAmountNotYetInvoiced` | **Ported**. |
| `_compute_l10n_it_edi_doi_warning` | `79-111` | `saleOrderDoiWarning` | **Ported** in `lib/warnings.ts`; the `_origin` stored amount is an input. |
| `_compute_fiscal_position_id` | `113-119` | `declarationFiscalPosition` | **Ported** (shared with the move). |
| `_prepare_invoice` | `121-136` | `prepareInvoiceDeclarationId` | **Ported** as the value decision. |
| `copy_data` | `138-146` | `copyDeclarationValues` | **Ported**. |
| `_l10n_it_edi_doi_check_configuration` | `148-175` | `saleOrderConfigurationErrors` | **Ported** as the error list; recordset equality of `tax_ids` is modelled as an id-set comparison (`lib/ids.ts`). |
| `action_quotation_send`, `action_quotation_sent`, `action_confirm` | `177-187` | `saleOrderConfigurationErrors` | **Gap**: the check is ported, the action dispatch and the `super()` calls are ORM behavior not ported. |
| `_check_l10n_it_edi_doi_id` | `189-200` | `getValidityWarnings` | **Ported** (the constraint body is the warning list); the `ValidationError` raise is the caller's. |
| `action_open_declaration_of_intent` | `202-210` | `documentDeclarationAction` | **Ported**. |
| `_l10n_it_edi_doi_get_amount_not_yet_invoiced` | `212-256` | `saleOrderAmountNotYetInvoiced` | **Ported**; ordered `tax_ids.ids` equality is preserved (`sameIds`) and the per-order `compare_amounts` uses the declaration currency rounding. |

### Supporting models

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `account.tax._never_unlink_declaration_of_intent_tax` | `models/account_tax.py:8-12` | `declarationTaxUnlinkError` | **Ported** in `lib/unlink.ts`. |
| `account.fiscal.position._never_unlink_declaration_of_intent_fiscal_position` | `models/account_fiscal_position.py:10-14` | `declarationFiscalPositionUnlinkError` | **Ported**. |
| `res.company.l10n_it_edi_doi_tax_id`, `..._fiscal_position_id` | `models/res_company.py` | none | **Out of scope**: storage. |
| `res.partner.l10n_it_edi_doi_ids` | `models/res_partner.py:9-14` | none | **Out of scope**: storage and its domain. |
| `res.partner.l10n_it_edi_doi_action_open_declarations` | `models/res_partner.py:16-28` | `partnerDeclarationsAction` | **Ported** as the window-action payload. |
| `account.chart.template._get_it_edi_doi_account_tax` | `models/account_chart_template.py:9-13` | `DOI_TAX_TEMPLATE_VALUES` | **Out of scope** for the CSV parse and tag dereference; the payload values are recorded in `lib/template.ts`. |
| `account.chart.template._get_it_edi_doi_account_fiscal_position` | `15-17` | `DOI_FISCAL_POSITION_TEMPLATE_VALUES` | **Out of scope** for the parse; the payload values are recorded. |
| `account.chart.template._get_it_edi_doi_res_company` | `19-26` | `chartTemplateCompanyDefaults` | **Ported** as the company-default values. |

### Data files

| Odoo 20 file | Rewrite entry point | Status and evidence |
| --- | --- | --- |
| `data/invoice_it_template.xml:5-13` (`AltriDatiGestionali` with `INTENTO`, display name, issue date) | `declarationLinePayload` | **Ported** as the payload values in `lib/invoice-payload.ts`; QWeb rendering is **Out of scope**. `format_date` is injected. |
| `data/template/account.tax-it.csv` | `DOI_TAX_TEMPLATE_VALUES` | **Out of scope** for loading; the payload values are recorded. |
| `data/template/account.fiscal.position-it.csv` | `DOI_FISCAL_POSITION_TEMPLATE_VALUES` | **Out of scope** for loading; the payload values are recorded. |
| `views/*.xml`, `security/ir.access.csv`, `i18n/*` | none | **Out of scope**: views, access rights and translations. |

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-it-edi-doi/tests/`:

- The full warning strings of `tests/test_amounts_and_warnings.py` for a draft
  invoice (2 x 2000), a posted invoice, a draft sale order (2 x 2000) and the
  confirmed-order replacement; the threshold decision at the currency
  rounding.
- The validity error and warning branches (draft, active, terminated,
  invoice versus sale order, date range, missing date, invoiced-amount
  rounding).
- State transitions for every state and action, the selection decision, the
  signed move amount, the sale order not-yet-invoiced amount (discount,
  additional invoiced quantities, exact tax ids, positive-only per order), the
  configuration checks, the post checks and the copy defaults.
- The window-action payloads, unlink messages, chart-template values and the
  FatturaPA line payload.

Unknown or not implemented:

- ORM fields, stored computes, depends wiring, ondelete triggers, record
  iteration and the raises around the ported decisions.
- The real `_compute_quantity` UoM service (injected), `formatLang` locale
  formatting and currency symbol placement (injected), translations and
  `context_today` (input).
- NewId recordset identity: a sale line without a persisted id is not keyed in
  the additional-quantity map.
- Views, report templates, CSV loading, access rights, chart installation and
  any HTTP/FatturaPA exchange.

Evidence: `odoo-old/addons/l10n_it_edi_doi/models/*.py`,
`odoo-old/addons/l10n_it_edi_doi/data/`,
`odoo-old/addons/l10n_it_edi_doi/tests/test_amounts_and_warnings.py`,
`odoo-old/addons/account/models/account_move.py`, and the tests under
`packages/addon-l10n-it-edi-doi/tests/`.
