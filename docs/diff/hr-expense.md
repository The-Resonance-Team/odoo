# HR expense behavior

## Scope

Odoo 20 `hr.expense` (Expense) is the expense record of the HR Expense
addon: it derives its currency and currency rate, computes the tax-included
totals and the tax/untaxed parts through the tax engine, applies per-job
position reimbursement limits, chooses the payment method line and journal,
derives the unit of measure, taxes and account from the product, computes the
state from its journal entry and approval state, picks the employee and the
default approver, groups expenses by receipt checksum and by duplicate keys,
counts split siblings and attachments, decides the edit, reset, account edit
and approve rights, validates the required fields and the one-expense-per-
payment constraint, and plans the submit, approve, refuse, pay, reset and
policy-cap actions with their guards.

The rewrite's storage already exists (`packages/pkg-db`, `HrExpense`).
Storage is not behavior. This slice adds the pure behavior in
`packages/addon-hr-expense`: one root entry point,
`packages/addon-hr-expense/index.ts`, with `lib/` private. Tests import
only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-hr-expense` sits in tier 4, above
`addon-account` (tier 3), `addon-hr` and `addon-product` (tier 2) and
`addon-uom` (tier 1).

Out of scope: the move and payment values, mail alias import, attachment
storage and ORM/DML (`create`, `write`, `unlink`, `ondelete`), the actual state
writes (the actions are ported as plans the caller applies), mail activities
and notifications, move creation/reversal and payment execution. The split
wizard, the duplicate wizard, the refuse wizard and the job-position
uniqueness constraint are UI actions or checks over stored values, not pure
plans.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; `addons/hr_expense/models/hr_expense.py` unless stated
otherwise.

"Ported" means the pure body is in `addon-hr-expense` and unit-tested; it
does not mean the ORM wiring is ported.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_check_required_fields` | `339-361` | `checkRequiredFields` | **Ported** as ordered error codes: draft expenses are skipped; a non-draft one needs a description, a product (unless refused), an employee and a non-zero total in both currencies. Evidence: `tests/test_expenses.py:668-716`, `tests/test_expenses_mail_import.py:219-232`. |
| `_check_o2o_payment` | `364-367` | `checkO2oPayment` | **Ported**: a payment linked to more than one expense is refused. No Odoo test covers it. |
| `_compute_currency_id` | `373-377` | `computeCurrencyId` | **Ported**: a draft expense of a product with a cost takes the company currency, else the field keeps its value. Cases derive from the source. |
| `_compute_is_own_expense` | `379-383` | `computeIsOwnExpense` | **Ported**: the employee's user is the current user; an empty many2one is never equal. Cases derive from the source. |
| `_compute_is_editable` | `385-447` | `computeIsEditable` | **Ported**: no company or a closed/posted expense locks (unless superuser), HR admins always edit, owners edit drafts, designated/approver managers edit others. Group membership, `env.su` and the sudo search are inputs. Evidence: `tests/test_expenses_access_rights.py:16-51,349-373`. |
| `_get_default_currency_rate` | `466-474` | `getDefaultCurrencyRate` | **Ported** through `pkg-currency`'s rate selection: `res.currency._get_conversion_rate` is the inverse of the rate ratio (`res_currency.py:225-240,348-357`). Evidence: `tests/test_expenses.py:343-441` (HRK 1:2 and GBP 1:1.52). |
| `_set_expense_currency_rate` | `476-478` | folded into `computeCurrencyRate` (`defaultRate` input) | **Ported** as the default-rate fallback of the rate compute; the per-record write is the caller's. |
| `_compute_currency_rate` | `480-500` | `computeCurrencyRate` | **Ported**: company total over currency total (or the default rate without one) and the `1 X = N Y` label at 6 digits; 1 and no label in the company currency. Evidence: `tests/test_expenses.py:386-391`. |
| `_compute_is_multiple_currency` | `502-507` | `computeIsMultipleCurrency` | **Ported**: the expense currency differs from the company one, both falling back to the environment company currency. |
| `_compute_from_product` | `509-513` | `computeFromProduct` | **Ported**: a non-zero standard price at the company currency rounding is a cost; a supplier tax of the company (or of no company) is a tax. Evidence: `tests/test_expenses.py:488-511`. |
| `_compute_uom_id` | `515-518` | `computeUomId` | **Ported**: the product unit of measure. Evidence: `tests/test_expenses.py:505-507`. |
| `_compute_state` | `520-559` | `computeState` | **Ported**: the documented priority list over the move state/payment state/origin payment state, the payment mode, an existing bill, the residual and the approval state. `account.move._get_invoice_in_payment_state()` is an input. Evidence: `tests/test_expenses_states.py` (regular flow, cancel/unlink/reverse, employee-specific flows, company-specific flow, autovalidation). |
| `_compute_from_employee_id` | `561-565` | `computeFromEmployeeId` | **Ported**: the employee's department and `_get_default_responsible_for_approval()`. |
| `_compute_total_amount_currency` | `567-574` | `computeTotalAmountCurrency` | **Ported** for the `product_has_cost` filter (an input): the tax-included total of the price/quantity base line. The tax math is `pkg-tax`'s `computeBaseLinesTaxDetails`. Evidence: `tests/test_expenses.py:79-84`. |
| `_compute_total_amount` | `587-653` | `computeTotalAmount` | **Ported**: nothing without a company, the currency total in the company currency, the converted tax-included total in a foreign currency (skipped when currency, currency total, date and company are unchanged). Faithful quirk: the source passes `currency=company_currency_id`, which the base-line loader ignores (it reads `currency_id`). Evidence: `tests/test_expenses.py:386-391,396-405`. |
| `_get_expense_job_position_limit` | `655-661` | `getExpenseJobPositionLimit` | **Ported**: first line matching the employee job, else the first generic line, else none; the product lines are inputs in `sequence, id` order. Evidence: `tests/test_expense_job_position_limits.py`. |
| `_compute_has_expense_job_position_limit` | `663-679` | `computeHasExpenseJobPositionLimit` | **Ported**: an employee-paid expense with a limit. Evidence: `tests/test_expense_job_position_limits.py:118-130`. |
| `_compute_expense_job_position_limit_amount` | `682-694` | `computeExpenseJobPositionLimitAmount` | **Ported**: 0 without a limit, else the limit amount. |
| `_compute_expense_job_position_limit_amount_currency` | `696-707` | `computeExpenseJobPositionLimitAmountCurrency` | **Ported**: the limit at the expense rate, rounded in the expense (or company) currency; 0 without a rate. |
| `_compute_is_expense_exceeding_job_position_limit` | `709-718` | `computeIsExpenseExceedingJobPositionLimit` | **Ported**: the total compared to the limit at the company currency rounding. Evidence: `tests/test_expense_job_position_limits.py:30-45,89-101`. |
| `_compute_tax_ids` | `720-726` | `computeTaxIds` | **Ported**: the product supplier taxes of the company (or of no company); a record without company is skipped (null). Evidence: `tests/test_expenses.py:508-509`. |
| `_compute_split_expense_count` | `727-741` | `computeSplitExpenseCount` | **Ported**: the read-group count of the split origin, 0 without one. The read group is an input. |
| `_compute_tax_amount_currency` | `743-766` | `computeTaxAmountCurrency` | **Ported**: tax and untaxed parts of the currency total through `pkg-tax`. Evidence: `tests/test_expenses.py:81-84,282-334`. |
| `_compute_tax_amount` | `768-796` | `computeTaxAmount` | **Ported**: the currency values in the company currency, recomputed from the company total in a foreign one (same `currency` kwarg quirk). Evidence: `tests/test_expenses.py:430-441`. |
| `_compute_price_unit` | `798-824` | `computePriceUnit` | **Ported**: draft only; the product standard price in the expense UoM (`addon-product`'s `priceCompute`, `product_product.py:1355-1384`) or the rounded total over the quantity (total at zero quantity). Evidence: `tests/test_expenses.py:218-228`. `_needs_product_price_computation` (`:1881-1884`) is the `needsProductPriceComputation` input. |
| `_compute_payment_method_line_id` | `826-829` | `computePaymentMethodLineId` | **Ported**: the first selectable line. Evidence: `tests/test_expenses.py:614-636`. |
| `_compute_selectable_payment_method_line_ids` | `831-856` | `computeSelectablePaymentMethodLineIds` | **Ported**: the company allowed lines when non-empty, else the searched ones. The search is an input. |
| `_compute_account_id` | `858-874` | `computeAccountId` | **Ported**: existing bill payable, vendor (or company) payable, product expense, company expense. The product accounts and payable-line filter are inputs. Evidence: `tests/test_expenses.py:510-511`. |
| `_compute_employee_id` | `876-880` | `computeEmployeeId` | **Ported**: without a context default, the current user's employee in the expense company (null when none); with one, the field is untouched. Evidence: `tests/test_expenses_access_rights.py:349-373`. |
| `_compute_same_receipt_expense_ids` | `882-904` | `computeSameReceiptExpenseIds` | **Ported**: the other expenses sharing an attachment checksum, excluding split children; the checksum read group is an input. Odoo raises `KeyError` when the group misses the expense; the port throws. No Odoo test covers it. |
| `_compute_duplicate_expense_ids` | `906-930` | `computeDuplicateExpenseIds` | **Ported**: the SQL join and `HAVING COUNT > 1` over the six compared fields, replayed in memory; each selected expense of a group gets the whole group. The table and selection are inputs. No Odoo test covers it. |
| `_compute_analytic_distribution` | `932-942` | `computeAnalyticDistribution` | **Ported**: a non-empty model distribution wins, else the current one. The `_get_distribution` search is an input. |
| `_compute_nb_attachment` | `944-954` | `computeNbAttachment` | **Ported**: the attachment read-group count of `_origin.id`, 0 for a new record. The read group is an input. |
| `_compute_can_reset` | `956-981` | `computeCanReset` | **Ported**: a valid company and an all approver (`has_groups` is AND), a managed employee, the expense manager, or the owner of a draft/submitted expense. Groups and the sudo search are inputs. Evidence: `tests/test_expenses_access_rights.py:44-51`. |
| `_compute_can_edit_account` | `983-990` | `computeCanEditAccount` | **Ported**: an invoicing user edits an approved expense whose move is not posted. |
| `_compute_can_approve` | `992-996` | `computeCanApprove` | **Ported**: no cannot-approve reason. |
| `_get_cannot_approve_reason` | `1659-1714` | `getCannotApproveReason` | **Ported** as a reason code (`company`, `not-team-approver`, `own-expense`, `not-your-department`); the source returns a translated message with the expense name. Evidence: `tests/test_expenses_access_rights.py:75-107`. |
| `_check_can_approve` | `1653-1657` | `checkCanApprove` | **Ported**: the cannot-approve reasons of every record, in recordset order. Evidence: `tests/test_expenses_access_rights.py:88-107`. |
| `_check_can_refuse` | `1710-1713` | `checkCanRefuse` | **Ported**: the same reasons as approval (only the message differs). Evidence: `tests/test_expenses.py:1403-1441`. |
| `_check_can_reset_approval` | `1715-1719` | `checkCanResetApproval` | **Ported**: every expense needs `can_reset`, and no linked move may leave the draft state. Evidence: `tests/test_expenses_access_rights.py:44-51`, `tests/test_expenses.py:214`. |
| `_check_can_create_move` | `1721-1726` | `checkCanCreateMove` | **Ported**: approved expenses only, each with a payment mode. |
| `_compute_journal_id` | `998-1006` | `computeJournalId` | **Ported**: the payment method journal for a company card, the default journal for an employee expense, none otherwise. Evidence: `tests/test_expenses.py:614-636`. |
| `_get_default_journal` | `2317-2330` | `getDefaultJournalId` | **Ported**: the company expense journal, the closest parent company's, the first purchase journal. The parent order and search are inputs. |
| `_get_expense_managers` | `hr_employee.py:55-61` | `getExpenseManagerIds` | **Ported**: the union of expense manager, parent user and department manager user. |
| `_get_default_responsible_for_approval` | `1862-1878` | `getDefaultResponsibleForApproval` | **Ported**: expense manager, then the department manager when a team approver, then the parent user, each dropped when it is the employee's own user. |
| `action_submit` / `_can_be_autovalidated` | `1408-1425` | `planSubmit` | **Ported**: the submitter is the expense employee or an approver, a missing manager takes the default responsible, and expenses with no approver are auto-validated instead of submitted. The writes and mail are the caller's. Evidence: `tests/test_expenses.py:88-100`, `tests/test_expenses_access_rights.py:44-51`, `tests/test_expenses_states.py:196-204`. |
| `action_approve` | `1427-1435` | `planApprove` | **Ported**: the approval guard first, then the duplicate wizard for duplicates in submitted/approved/posted/paid/in_payment, else `_do_approve`. Evidence: `tests/test_expenses_states.py:31-52`. |
| `action_refuse` | `1437-1442` | `planRefuse` | **Ported**: the refusal guard, then the wizard over every expense; a mixed selection reports only the blocked expenses. Evidence: `tests/test_expenses.py:1403-1441`. |
| `action_pay` | `1444-1448` | `computePaymentPartnerBankId` | **Ported** for the partner bank selection (the register-payment action itself is the caller's): one bank account is passed, none or several are not. No Odoo test covers it. |
| `action_reset` | `1450-1462` | `planReset` | **Ported**: the reset guard, then draft moves to unlink and non-draft moves to reverse with their invoice date, before `_do_reset_approval`. The guard refuses any non-draft move, so the reverse list is empty in practice (a faithful redundancy). Evidence: `tests/test_expenses.py:214`, `tests/test_expenses_access_rights.py:44-51`. |
| `action_cap_reimbursement_to_policy` | `1464-1499` | `planCapReimbursement` | **Ported** up to the wizard: only an approvable submitted expense exceeding a limit is capped, the limit goes on the first split line and the rounded excess on the second. Creating the wizard, approving the capped expense and refusing the excess are the caller's. Evidence: `tests/test_expense_job_position_limits.py:123-161`. |
| `_do_approve` | `1728-1737` | `doApprove` | **Ported**: submitted/draft expenses get the approval stamp (approved, manager, date); move creation and mail are the caller's. Evidence: `tests/test_expenses_states.py:47-52`. |
| `_do_reset_approval` | `1818-1820` | `doResetApproval` | **Ported**: clears the approval state and date, the last notification and the move link. |
| `_do_refuse` | `1822-1839` | `doRefuse` | **Ported**: a non-draft move blocks, draft moves are unlinked, the approval state becomes refused; posting the reason message is the caller's. |
| `_get_split_values` | `1841-1860` | `getSplitValues` | **Ported**: the expense halved at the currency decimals, rounded up on the first line and down on the second (`pkg-currency`'s `floatRound`), carrying the origin fields. Evidence: `tests/test_expenses.py:238-343`. |
| `_needs_product_price_computation` | `1881-1884` | inlined as `computePriceUnit`'s `needsProductPriceComputation` | **Ported**: the hook returns `product_has_cost`. |
| `_prepare_base_line_for_taxes_computation` | `2219-2224` | `prepareExpenseBaseLine` | **Ported** on top of `account.tax._prepare_base_line_for_taxes_computation` (`account_tax.py:1596-1685`) as a `pkg-tax` base line: special mode `total_included`, rate `currency_rate`, partner vendor. |
| `product._price_compute` / `_get_product_accounts` / `_get_distribution` | product, account, analytic | `addon-product`'s `priceCompute`; accounts and distribution are inputs | **Reused or caller-resolved**: the standard price in another UoM is addon-product behavior; the account and distribution model reads are ORM searches supplied as values. |

## Verified versus unknown

**Verified** by `packages/addon-hr-expense/tests/` (159 tests across fifteen files): the
tax-included totals and tax/untaxed parts of the 15% and two-tax products
(1600/208.70/1391.30, 160/36.92/123.08, 1000/130.43/869.57) and the split
lines (500/115.38/384.62, 300/39.13/260.87), the unit price from a total with a
zero quantity, the product standard price converted across units of measure,
the currency rate (0.5, 1.52, overrides, label at 6 digits), the currency
compute fallbacks, the whole state machine (draft/submitted/approved/posted/
in_payment/paid/refused, cancelled moves, existing bills, residuals at the
currency rounding), the editable/reset/account-edit/approve rights and reasons,
the product-derived cost/tax/UoM/tax ids/account, the analytic distribution
fallback, the payment method line and journal selection, the job-position
limit selection (specific, any job, generic, override, sequence, company-paid,
conversion, exceeding at the rounding), the employee/approver resolution and
subordinate search, the same-receipt, duplicate, split-count and
attachment grouping, the required-field and one-expense-per-payment checks, the
submit permission/manager/auto-validation plan, the approve duplicate branch,
the refuse reasons of a mixed selection, the partner-bank selection, the reset
move plan, the cap-to-policy amounts and the approval/reset/refusal write
values, and the split values (halving, the odd cent up/down). Expected values
are transcribed from the Odoo source; the amount, currency, state, rights,
product, payment, job-limit, check and action cases also follow the cited Odoo
tests. No differential run against a live Odoo is included in this slice.

**Unknown**: ORM compute/store/`depends` wiring and recompute triggers;
multi-record recordsets (each function takes one record's values, while Odoo
loops and sometimes assigns a value built from all records); context-dependent
values (`uid`, `lang`, `allowed_company_ids`, `default_employee_id`); access
rules; translations (the reason codes and the currency-rate label are English);
group implication (`has_group` is an input boolean, not resolved from the
group hierarchy); the server timezone behind `fields.Date.context_today`
(dates and default rates are inputs); the `account.move` payment state values
and `_get_invoice_in_payment_state()` (the accountant/enterprise override is
an input); the `hr_expense` job-position limit line ordering and the product's
limit lines; the PostgreSQL order of `ARRAY_AGG(DISTINCT ...)` (the port sorts
ids) and its float equality (the port compares JS numbers); the Python set
order of the same-receipt ids (the port sorts); the attachment, split and
duplicate read groups; the `_get_distribution` model search; the product
account lookup and the existing bill payable-line filter; the purchase journal
search and the parent company order of the default journal; the
`with_company` employee resolution; the tax engine's repartition and
price-include behavior (`pkg-tax`); the `currency` kwarg quirk documented
above; the empty-recordset field reads the source relies on (the port returns
0 or null).

**Unknown** for the checks, actions and approval: the ORM write order and the
transaction rollback behind a submit/approve/refuse raise (the plans assume no
partial write); the wizard actions and their contexts (split, duplicate,
refuse); the recordset order of `duplicate_expense_ids` and `account_move_id`;
`fields.Datetime().now()`, `fields.Date.context_today` and
`currency_id.decimal_places` (inputs); the access rules and company context
that make a move or a write fail (only the pure guards are ported); the move
reversal/unlink details, the payment register action and the mail/activity
effects (the caller's); and the analytic validation in the cap action.

**Unknown** for the tax computes: the company's `tax_calculation_rounding_method`
is an input; cash rounding and the tax option sets are not part of an expense;
the foreign-currency tax amount reads the document-currency totals into the
company-currency `tax_amount` field, exactly like the source (a faithful
quirk, not a fix).

Evidence: `odoo-old/addons/hr_expense/models/hr_expense.py`,
`odoo-old/addons/hr_expense/models/hr_employee.py`,
`odoo-old/addons/hr_expense/tests/`,
`odoo-old/addons/account/models/account_tax.py`,
`odoo-old/odoo/addons/base/models/res_currency.py` and the tests under
`packages/addon-hr-expense/tests/`.

## Intentional differences

- Odoo's `False` is `null` (ids, dates, numbers, selection values); record ids
  are `bigint`, while the `pkg-tax`/currency engine keeps its own numeric ids.
- A compute that Odoo skips (`continue`) returns `null` ("no assignment")
  instead of writing the field.
- `_get_cannot_approve_reason`, the constraint checks and the action guards
  return reason codes, not translated messages with the expense name.
- The actions return plans (ids to write and the values to write) instead of
  performing the writes; the caller applies them.
- `planSubmit` returns no manager assignments when the permission check fails:
  the source assigns inside the loop but the raise rolls the transaction back.
- Set-ordered many2many values and SQL aggregates are sorted by id.
- The SQL duplicate join is replayed in memory with SQL's NULL semantics; the
  `COUNT` of joined rows is equivalent to the count of distinct table rows
  because the selected expenses are themselves table rows.
