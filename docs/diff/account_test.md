# Account test

## Scope

Odoo 20 `account_test` adds manual accounting consistency checks
(Reporting > Accounting > Accounting Tests). It stores `accounting.assert.test`
definitions (name, description, active flag, sequence, and a Python code
snippet) and renders a QWeb PDF report that executes each snippet through
`safe_eval` with a limited database-cursor context.

The rewrite adds `packages/addon-account-test`: one root entry point,
`packages/addon-account-test/index.ts`, with `lib/` private. Tests import
only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-account-test` sits in tier 4, above
`addon-account` (tier 3).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/account_test/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-account-test` and unit-tested; it
does not mean the ORM wiring, QWeb report, views, security, or Python
execution are ported.

## Method mapping

### `accounting.assert.test` (`models/accounting_assert_test.py`)

| Odoo 20 field or behavior | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_name`, `_description`, `_order = "sequence"` | `19-22` | none | **Out of scope**: ORM model metadata and ordering. |
| `name` (required, translatable), `desc` (translatable), `code_exec` (required, default), `active` (default True), `sequence` (default 10) | `24-28` | `CODE_EXEC_DEFAULT`, `normalizeAccountingAssertTest`, `AccountingAssertTestDefinition`, `AccountingAssertTestInput` | **Ported** for the default/shape decisions (default code template, `active` defaults to true, `sequence` defaults to 10, `desc` defaults to null). Required/translation enforcement and ORM storage are the caller's. No Odoo unit test; values transcribed from the source. |
| Active shipped data records | `data/accounting_assert_test_data.xml` | `ACCOUNTING_ASSERT_TEST_DATA` | **Ported** as reference data (keys, sequence, names, descriptions and the Python code strings for the six uncommented records). Commented-out records in Odoo (`account_test_04`, `account_test_08`) are intentionally omitted. The SQL/Python bodies are not executable in this runtime. |

### `report.account_test.report_accounttest` (`report/report_account_test.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_execute_code` result normalization | `23-70` | `normalizeTestResults`, `formatTestResultItem`, `orderColumns`, `SUCCESS_MESSAGE` | **Ported** for the pure formatting decisions: a non-list/set result is wrapped as a single item; an empty result becomes the success message; dict items render as `key: value` pairs joined by `, ` in `column_order` (or object key order when absent), skipping keys not present on the item; other values are stringified. No Odoo unit test; logic transcribed from the source. |
| `_execute_code` execution context (`cr`, `uid`, `reconciled_inv`, `result`, `column_order`, `_`) and `safe_eval` | `23-49` | none | **Out of scope**: executes user-supplied Python against an Odoo database cursor via `safe_eval`; no equivalent runtime exists in the rewrite. |
| `_get_report_values` | `72-84` | none | **Out of scope**: report service wiring (`ir.actions.report`, record browse, datetime). |

### Views, report template, security, manifest

| Odoo 20 artifact | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Form/list/search views and menu action | `views/accounting_assert_test_views.xml` | none | **Out of scope**: UI. |
| QWeb report template and report action | `report/report_account_test_templates.xml`, `report/accounting_assert_test_reports.xml` | none | **Out of scope**: QWeb/PDF rendering. |
| Access rules | `security/ir.access.csv` | none | **Out of scope**: security. |
| Manifest and module wiring | `__manifest__.py`, `__init__.py` | none | **Out of scope**: Odoo module packaging. |

## Out of scope

- Executing accounting test Python snippets (`safe_eval`) and the `cr`/`uid`/
  `reconciled_inv`/`_` execution context.
- The QWeb PDF report, report action, views, menus and security rules.
- ORM storage, translations and required-field enforcement.
- Making the shipped SQL/Python test bodies runnable against this repo's
  database (they target Odoo's schema and cursor API).

## Unknown

- No Odoo unit tests exist for this addon at the pinned ref; the port is
  transcribed from source, not differentially verified against Odoo behavior.
- The full set of runtime variables available to test snippets in real Odoo
  deployments beyond `cr`, `uid`, `reconciled_inv`, `result`,
  `column_order` and `_`.
- The exact report behavior when a snippet raises (Odoo surfaces the error;
  this package does not model execution).
- Whether other modules extend `accounting.assert.test` or the report context.
- The intended status of the commented-out data records (`account_test_04`,
  `account_test_08`) across Odoo versions.

## Intentional differences

- `normalizeTestResults` formats an already-produced result; it does not
  execute Python code. Code execution is intentionally not ported.
- `SUCCESS_MESSAGE` is the English string; Odoo translates it via
  `self.env._(...)`.
- Dict values are stringified with JavaScript `String(value)`; Odoo formats
  with Python `%s`. For numbers/strings this matches; for exotic values it
  may differ.
- Only the six active (uncommented) Odoo data records are exported; the two
  commented-out records are omitted rather than represented as inactive data.
