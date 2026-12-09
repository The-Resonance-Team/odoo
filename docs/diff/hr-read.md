# HR read service

## Scope

`apps/api/src/hr-employee-read` reads one HR employee aggregate through
Prisma and normalizes it with the pure ports of `@odoo/addon-hr`. It is a
read-only internal service: no write, no route, no `AppModule` registration.
Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/hr/models/hr_employee.py`, `hr_version.py` and
`hr_department.py`).

The aggregate is the employee header and its company, the department and job
inherited from the latest active `hr.version`, and that version itself. The
latest version is the active version with the greatest `date_version` (id
descending on a tie). Integration evidence:
`apps/api/test/hr-employee-read/` on a disposable PostgreSQL 19 with the full
migration replay.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `hr.employee._compute_display_name` | `hr_employee.py:1535-1541` | `computeEmployeeDisplayName` | **Applied** with read access, as the service is trusted internal code. The public employee fallback is not read. Test: a named employee displays its name. |
| `hr.department._compute_complete_name` | `hr_department.py:80-86` | `computeDepartmentCompleteName` | **Applied** over the loaded parent chain (level by level, cycle-safe). Test: `Platform` under `Engineering` reads `Engineering / Platform`. |
| `hr.department._compute_display_name` | `hr_department.py:38-43` | `computeDepartmentDisplayName` | **Applied** with `hierarchical_naming` default true. Test: the display name equals the complete name. |
| `hr.version._compute_job_title` | `hr_version.py:230-234` | `computeJobTitle` | **Applied** with the persisted version as its own origin (`_origin.job_id` equals the current job). Test: a custom title is kept while the job is unchanged; a non-custom one follows the job name. |
| `hr.version._compute_company_id` | `hr_version.py:202-205` | `computeVersionCompanyId` | **Applied**. Test: the version company is the employee company, also exposed next to the stored one. |
| `hr.version._compute_dates` | `hr_version.py:760-793` | `computeVersionDates` | **Applied**. The employee's active version dates are an input. Test: `max(date_version, contract start)` to the contract end. |
| `hr.version._compute_is_current`, `_compute_is_past`, `_compute_is_future` | `hr_version.py:517-532` | `computeVersionPeriodState` | **Applied**. `today` is an input, defaulting to the UTC date. Test: inclusive start/end bounds and the future/past states. |
| `hr.version._get_contract_wage` | `hr_version.py:643-652` | `getContractWage` | **Applied** over the stored wage; the exact DECIMAL text is exposed next to it. Test: a 3000.50 wage reads 3000.5. |

## Intentional differences

- `hr.employee.current_version_id` also filters `date_version <= today` and
  falls back to the earliest version when every version is in the future
  (`hr_employee.py:835-866`). This read takes the latest active version by
  date instead; the period state tells a caller whether it is current, past or
  future. Unknown: which version Odoo's daily cron would have stored for a
  given data set at a given moment.
- Odoo's `context_today` uses the user's timezone; `today` defaults to the
  UTC date here.
- The employee display name assumes read access; the `hr.employee.public`
  fallback and access groups are not modelled.
- Translated names resolve with the read services' deterministic fallback
  (requested language, en_US, then the first sorted string), not Odoo's ORM
  language negotiation.
- `getContractWage` keeps Odoo's `False` for an unset Monetary; ids are
  `bigint` and many2one `False` values are `null`.
- Company record rules and multi-company visibility are not modelled: the
  service reads by id and the caller is trusted internal code.

## Verified versus unknown

**Verified** by `apps/api/test/hr-employee-read/hr-employee-read.integration.ts`
(6 tests) on PostgreSQL 19 with the full migration replay: an employee with a
two-level department, a job and three versions (older, latest, archived) reads
the aggregate with the department complete/display name, the job name, and the
normalized latest version (job title, company, inclusive dates, period state,
contract wage); an employee without a version reads null department, job and
version; the requested language resolves translated department and job names;
the period state follows `today`; a missing id reads null; a malformed id or
date fails with `invalid_request` before any query.

**Unknown**: the unapplied version computes listed in the
[HR version ledger](hr-version.md) (work address, work location, department
membership, allowed country states, normalized wage with a calendar); access
rules and record rules; the exact translation fallback of the ORM; values that
depend on a live Odoo environment. No differential run against a running Odoo
is included in this slice.
