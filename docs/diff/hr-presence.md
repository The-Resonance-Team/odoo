# HR presence

## Scope

Odoo 20 `hr_presence` (Employee Presence Control) extends `hr.employee`,
`hr.employee.public`, `res.users.log`, `res.company` and
`res.config.settings` with presence flags, an IP/email presence check, a
presence state compute and manual presence actions. The rewrite's storage
already exists (`packages/pkg-db`); storage is not behavior. This slice adds
the pure behavior in `packages/addon-hr-presence`: one root entry point,
`packages/addon-hr-presence/index.ts`, with `lib/` private. Tests import only
root entry points. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-hr-presence` sits in tier 5, above
`addon-hr` (tier 2), `addon-hr-holidays` (tier 3), `addon-hr-attendance`
(tier 3) and `addon-sms` (tier 4), matching the `hr_presence` manifest
dependencies (`hr`, `hr_holidays`, `sms`). Since #369 the package declares
one workspace dependency, `@odoo/addon-hr-attendance`: the presence check
and the presence state compute are canonical there and re-exported here (see
below). The other ports take plain values (the employee state, working-now
and absence inputs), so the tier order represents the remaining Odoo
dependencies.

Out of scope: the websocket code (`ir_websocket.py`), views, data, mail and
SMS templates, assets, security and ORM/DML.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; `addons/hr_presence/models/` unless stated otherwise (the
directory is 243 lines across seven files including `__init__.py`; 204
lines without the excluded `ir_websocket.py` (31) and `__init__.py` (8)).

"Ported" means the pure body is in `addon-hr-presence` (or, for the
presence check and state, in `addon-hr-attendance` and re-exported here) and
unit-tested; it does not mean the ORM wiring is ported.

## Canonical owner of the presence port (#369)

`addon-hr-attendance` carries the canonical port of `_check_presence` and
`_compute_presence_state` in `packages/addon-hr-attendance/lib/presence.ts`
(first ported in slice #256). `addon-hr-presence` is tier 5 and may import
`addon-hr-attendance` (tier 3), so it re-exports the two functions and their
four types (`HrPresenceState`, `PresenceCheckValues`,
`PresenceCheckResult`, `PresenceStateValues`) from its entry point instead
of keeping a second copy; the duplicated local implementations are removed.
The attendance ledger records the canonical side. Odoo's `hr_attendance`
does not depend on `hr_presence`: the import is a rewrite layering decision
(the lower-tier package owns the shared port), not an Odoo dependency.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `email_sent`, `ip_connected`, `manually_set_present`, `manually_set_presence` fields | `hr_employee.py:16-19` | `PresenceCheckResult`, `ManualPresenceValues`, `PresenceStateValues` | **Storage only**: the flags are fields; the port models the values the computes read and the writes return. |
| `_check_presence` | `hr_employee.py:22-66` | `computePresenceCheck` (re-exported from `@odoo/addon-hr-attendance`) | **Ported** in `addon-hr-attendance`, re-exported here: the IP list is split without trimming, an employee is IP-connected when any logged IP is in it, and the email threshold (inclusive) runs on the employees left; the searched rows and counts are inputs and the flag sets are outputs. The flag reset and `hr_presence_last_compute_date` are writes (caller). No Odoo test covers it; cases derive from the source. |
| `get_presence_server_action_data` | `hr_employee.py:68-78` | — | **Out of scope**: server action reads and XML ids (data/UI). |
| `_action_set_manual_presence` | `hr_employee.py:80-86` | `checkManualPresenceAccess`, `manualPresenceValues` | **Ported**: the HR manager group check returns Odoo's English message or null instead of raising `UserError`, and the two written flags are returned. No Odoo test covers it; cases derive from the source. |
| `action_set_present` / `action_set_absent` | `hr_employee.py:88-92` | `manualPresenceValues` | **Ported** as the shared values (`true`/`false`). |
| `action_open_leave_request` | `hr_employee.py:94-115` | — | **Out of scope**: a window action over the leave models (views/UI). |
| `action_send_sms` | `hr_employee.py:121-143` | — | **Out of scope**: the SMS composer action, template lookup and translated body (SMS/UI). |
| `_compute_presence_state` | `hr_employee.py:146-161` | `computePresenceState` (re-exported from `@odoo/addon-hr-attendance`) | **Ported** in `addon-hr-attendance`, re-exported here, after `super()`: the control settings, last compute date (only its day of month is compared), working-now membership, activity flags, absence and the super state are inputs. Evidence: `hr_attendance/tests/test_hr_attendance_process.py:61-71` reads the state; `hr_presence` ships no test. |
| `hr_presence_state` values and labels | base field `hr/models/hr_employee.py:129-132`; `hr_presence` overrides `_compute_presence_state` (`hr_employee.py:146-161`) | `HrPresenceState` (re-exported), `HR_PRESENCE_STATE_LABELS`, `presenceStateLabel` | **Ported** as the three values and their display labels (Present, Absent, Off-Hours). Evidence: `hr/tests/test_hr_employee.py:906-956` (`test_presence_state_groupby`) asserts the three values. |
| `hr.employee.public` presence flags | `hr_employee_public.py:6-12` | `computePublicPresenceState` | **Ported** as the inherited delegation: `hr/models/hr_employee_public.py:165-166` copies `hr_presence_state` from the employee with `_compute_from_employee`; the public flags are plain fields. |
| `res.users.log.ip` | `res_users_log.py:6-9` | `PresenceCheckValues.employeeIps` | **Storage only**: the field is the IP log the check reads; the websocket write (`ir_websocket.py`) is out of scope. |
| `res.company.hr_presence_last_compute_date` | `res_company.py:7-10` | `PresenceStateValues.lastComputeDate` | **Storage only**: the date is an input to the state compute. |
| `res.config.settings.create` | `res_config_settings.py:4-12` | `shouldCheckPresence` | **Ported**: the `any(...)` trigger over the created configs; creating the records and calling the check are the caller. No Odoo test covers it; cases derive from the source. |

## Verified versus unknown

**Verified** by `packages/addon-hr-presence/tests/` (13 tests across four
files): the three state labels and the public delegation
(`presence-state.test.ts`); the re-export identity of `computePresenceCheck`
and `computePresenceState` with one smoke case each through the entry point
(`presence-re-export.test.ts`); the manager check with Odoo's message and
both manual write value sets (`manual-presence.test.ts`); the settings
trigger for none, IP, email and one-of-many configs
(`config-settings.test.ts`). The presence check and state branches (IP
matching against the configured list, the untrimmed split, an empty list, an
employee without a logged IP, the email threshold on the employees left and
its inclusive comparison, both controls off, the zero threshold, the kept
super state, each activity flag, the day-of-month-only comparison, the
absent branch and its flag override, a missing last compute date and
non-working employees) are verified in
`packages/addon-hr-attendance/tests/presence.test.ts` (16 tests), the
canonical owner. Expected values are transcribed from the Odoo source; the
state values also follow `test_presence_state_groupby`. No differential run
against a live Odoo is included in this slice.

**Unknown**: the ORM compute/store/`depends` wiring and recompute triggers;
multi-record recordsets (Odoo loops per employee, the port takes one); the
`res.users.log` and `mail.message` searches (replaced by maps: their
domains, sudo, midnight window and user/partner joins are caller behavior);
the server timezone of `Datetime.now()` (the port reads the UTC fields of the
naive `now` value, the repo convention); `env.company` versus
`employee.company_id` in the state compute (the port takes both values);
`_get_employee_working_now` and `employee.is_absent` (`addon-hr` and
`addon-hr-holidays` behavior, passed in); translations (labels and messages
are English in the port); access rights beyond the manager group check; the
websocket IP log; the leave and SMS actions; mail templates and the cron; UI.

## Intentional differences

- Odoo's `False` is `null` (dates, strings, selection values); ids are plain
  numbers.
- `checkManualPresenceAccess` returns Odoo's English message or `null`
  instead of raising `UserError`.
- The ORM searches are replaced by the rows they would return
  (`employeeIps`, `sentEmails`); the writes are returned values.
- The day-of-month-only comparison of the last compute date is kept
  faithfully: a compute on the same day number in another month counts.
- `addon-hr-presence` re-exports the presence check and state compute from
  `addon-hr-attendance` (#369): one implementation and one set of types for
  both addons.
- The unused `all_employees = employees` assignment at
  `hr_employee.py:33` has no behavior and no port.

Evidence: `odoo-old/addons/hr_presence/models/hr_employee.py`,
`odoo-old/addons/hr_presence/models/hr_employee_public.py`,
`odoo-old/addons/hr_presence/models/res_users_log.py`,
`odoo-old/addons/hr_presence/models/res_company.py`,
`odoo-old/addons/hr_presence/models/res_config_settings.py`,
`odoo-old/addons/hr/models/hr_employee.py:129-132`,
`odoo-old/addons/hr/models/hr_employee_public.py:165-166`,
`odoo-old/addons/hr/tests/test_hr_employee.py:906-955`,
`odoo-old/addons/hr_attendance/tests/test_hr_attendance_process.py:61-71`,
`packages/addon-hr-attendance/lib/presence.ts` and the tests under
`packages/addon-hr-presence/tests/` and
`packages/addon-hr-attendance/tests/`.
