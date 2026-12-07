# Account master data

## Scope

Odoo 20 `account.account` and `account.journal` provide accounting master
data: account codes and hierarchy, account-type constraints, journal codes and
defaults, and the accounting-date decision.

The rewrite's storage already exists in `pkg-db` (`AccountAccount` and
`AccountJournal` and their relations); storage does not establish behavior.
This slice adds the pure master-data behavior in `packages/addon-account`,
with one root entry point, `packages/addon-account/index.ts`, and `lib/`
private. Tests import only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-account` sits above `addon-product` and `addon-analytic`. The ticket
allows the package to import `pkg-tax` and `pkg-currency`; this slice needs
neither, so it declares no dependencies.

Out of scope, as in the ticket: the dashboard, payment method lines (payments
slice), alias/mail fields, sequences, and database constraints already in the
schema. The ORM recordset, context, cache and SQL plumbing stay in the caller.

## Method mapping

Status is per method, not general parity. "Ported" means the pure decision is
in `addon-account` and unit-tested; it does not mean the ORM wiring, the
database query or the message translation is ported. Odoo references use the
pinned read-only checkout `odoo-old/`.

### `account.account` (`account_account.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_check_reconcile` | `35-38` | `checkAccountReconcile` | **Ported and verified**: receivable/payable combinations with and without `reconcile`, other account types, and a null code printing Odoo `False`. |
| `_check_journal_consistency` | `176-247` | `checkAccountJournalConsistency` | **Ported and verified** for the pure SQL comparison: foreign-currency journals against the default account and inbound/outbound payment method accounts, with SQL NULL semantics for a missing account currency. The database rows are caller inputs; the query itself is not ported. |
| `_check_company_consistency` | `249-268` | `checkAccountCompanyConsistency` | **Ported and verified** for: an account without a company, a Bank & Cash account shared by two companies, and a journal item in a company outside the account's companies (including a child company). The `account.move.line` search is a database query; the caller supplies its company ids and the company hierarchy. |
| `_check_account_type_sales_purchase_journal` | `270-288` | `checkAccountTypeSalesPurchaseJournal` | **Ported and verified**: receivable/payable as a sale or purchase journal default account, and the passing combinations (other journal type, other account type, other account). |
| `_check_account_code` | `290-297` | `checkAccountCode` | **Ported and verified**: letters, digits, dots and dashes accepted; empty and null accepted (Odoo checks truthiness first); space, underscore, slash and non-ASCII rejected. |
| `_compute_code` | `316-320` | `computeAccountCode` | **Ported and verified** for the company-dependent `code_store` lookup by company root id. The SQL variant `_compute_sql_code` (`:322-324`) is not ported. |
| `_inverse_code` | `325-336` | `inverseAccountCode` | **Ported and verified**: the new `code_store` is returned with the code under the root company key, other companies kept, and clearing supported. Odoo's invalidate-and-recompute is the caller's. |
| `_compute_placeholder_code` | `339-348` | `computePlaceholderCode` | **Ported and verified** against Odoo's `test_placeholder_code` (`test_account_account.py:512-551`) plus sorting by company id and a company with no code. The SQL variant `_compute_sql_placeholder_code` is not ported. |
| `_compute_parent_ids` | `407-410` | `computeParentIds` | **Ported and verified**: `parent_path` split into ancestor ids, root and empty paths, and multi-digit ids. |

### `account.journal` (`account_journal.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_code` | `314-324` | `computeJournalCode` | **Ported and verified** with `_get_next_journal_default_code` (`:899-917`): an existing code is kept, the per-type prefix is used, the lowest free number below 100 wins, and no type or no free code gives none. The company-scoped search and per-company cache are caller inputs. |
| `_compute_default_account_type` | `452-463` | `computeDefaultAccountType` | **Ported and verified** for every journal type and the `%` fallback. |
| `_compute_suspense_account_id` | `511-521` | `computeSuspenseAccountId` | **Ported and verified**: bank/cash/credit only, own account first, then the company account, then none. |
| `_compute_accounting_date` | `524-530` | `computeAccountingDate` | **Ported and verified** for the date decision it delegates to, `account.move._get_accounting_date` (`account_move.py:7557-7597`): lock-date shift to the first open day, sale-document month/year caps, monthly and yearly reset branches, and `today` caps, including the values of Odoo's `test_out_invoice_onchange_invoice_date` and `test_in_invoice_onchange_invoice_date`. The sequence name, its reset period, the violated lock dates (`res.company._get_violated_lock_dates`, `company.py:875`) and `today` are caller inputs; deriving them is not ported. |
| `_check_bank_account` | `600-609` | `checkBankAccount` | **Ported and verified**: bank journals only, bank account company mismatch, holder/partner mismatch, and a bank account without a company. |
| `_check_company_consistency` | `611-618` | `checkJournalCompanyConsistency` | **Ported and verified** with Odoo's `test_changing_journal_company` (`test_account_journal.py:69-80`) scenario: a move in another company blocks the change, a move in a child company does not, and moves of other journals or the same company pass. The `account.move` search is supplied by the caller. |
| `_check_default_account` | ticket says `:619` | `checkJournalDefaultAccount` | **Unknown name, closest behavior ported**: no method named `_check_default_account` exists in the pinned source. `_check_type_default_account_id_type` (`:620-624`) is the check at that line and is ported and verified: sale/purchase journals cannot default to a receivable or payable account. |

## Verified evidence

- `cd packages/addon-account && bun test`: 68 tests, 111 expects, 4 files,
  all passing. Files: `account-account-checks.test.ts`,
  `account-account-code.test.ts`, `account-journal.test.ts`,
  `accounting-date.test.ts`.
- `cd packages/addon-account && bun check`: no type errors.
- From the repository root: `bun fmt`, `bun run lint`,
  `bun run lint:boundaries` (587 modules, no violations) and `bun check`
  (13 of 13 tasks) are green.

## Unknown and not claimed

- ORM wiring: recordsets, `sudo`, `with_company`, cache invalidation, onchange
  calls and translated constraint messages are not ported.
- The database queries behind `_check_journal_consistency`,
  `_check_company_consistency` (both models) and `_compute_accounting_date`
  are emulated from caller-supplied rows; their SQL is not executed here.
  Odoo does not order the `_check_journal_consistency` union, so which
  violation it reports is unspecified; the port reports deterministically.
- `account.`_compute_sql_*` variants and the `_search_placeholder_code`
  search are not ported.
- `_compute_accounting_date` with real journal sequences: deducing the number
  reset from a sequence name and resolving lock dates are untested here. Only
  the pure date branches are verified.
- `_check_company_consistency` on `account.account` is ported per account;
  Odoo groups accounts by their company set. The grouping is the caller's.
- Whether every Odoo constraint is reachable from the current schema, and
  whether the stored selections accept every Odoo value, is unknown; the
  schema's own CHECK constraints are separate work.
