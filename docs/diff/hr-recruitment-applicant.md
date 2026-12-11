# HR recruitment applicant core

## Scope

Odoo 20 `hr.applicant` provides the recruitment application record: partner
contact values, talent-pool membership and counts, duplicate application
counts, day/delay dates, meeting display, application status, and the
company/department/stage/recruiter computes.

The rewrite's storage already exists (`packages/pkg-db/prisma/models/hr_recruitment/hr_recruitment.prisma`,
`HrApplicant`). Storage is not behavior. This slice adds the pure behavior in
`packages/addon-hr-recruitment`: one root entry point,
`packages/addon-hr-recruitment/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-hr-recruitment` sits in tier 3 with `addon-account`, `addon-stock`,
`addon-crm`, `addon-hr-holidays` and `addon-hr-attendance`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/hr_recruitment/models/hr_applicant.py` unless stated
otherwise).

"Ported" means the pure body is in `addon-hr-recruitment` and unit-tested; it
does not mean the ORM wiring is ported.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_check_talent_pool_required` | `168-172` | `checkTalentPoolRequired` | **Ported**, verified with `test_talent_must_have_at_least_one_pool` (`hr_recruitment/tests/test_recruitment_talent_pools.py:380-392`): a talent that points at itself with no pool is refused. Returns Odoo's message instead of raising `ValidationError`. |
| `_compute_talent_pool_count` | `180-229` | `computeTalentPoolCount` | **Ported** for one applicant, verified with `test_talent_pool_count` (`test_recruitment.py:100-163`): counts 2, 1, 2, 2, 2, 2, 2, 0, 1 for t_A, t_B, A-G. The in-pool search rows are inputs; `is_applicant_in_pool` is computed first, as Odoo's depends order does. |
| `_compute_partner_phone_sanitized` | `231-236` | `computePartnerPhoneSanitized` | **Ported** for the fallback `_phone_format(...) or partner_phone`. `_phone_format` itself (phone_validation + phonenumbers + country) is an input, not ported. No `hr_recruitment` test exists. |
| `_compute_partner_phone_email` | `238-245` | `computePartnerPhoneEmail` | **Ported**; the partner email/phone are inputs. The closest Odoo case is `test_applicant_modify_email_number` (`test_recruitment.py:510-523`), which asserts the inverse round trip from applicant to partner. |
| `_inverse_partner_email` | `246-271` | none | **Out of scope**: partner creation/update, tracking and `UserError`. |
| `_compute_application_count` | `274-316` | `computeApplicationCount` | **Ported** for one applicant, verified with `test_duplicate_email` (`test_recruitment.py:37-55`), `test_similar_applicants_count` (`:57-98`) and `test_other_applications_count` (`:449-478`). The similar-applicant search rows are inputs. |
| `_compute_is_pool` | `318-321` | `computeIsPool` | **Ported**: a non-empty `talent_pool_ids` m2m assigns true. Source-transcribed; no Odoo test asserts the field directly. |
| `_get_similar_applicants_domain` | `322-348` | none | **Out of scope**: ORM domain construction and search. Its rows are the inputs of the count and pool computes. |
| `_compute_is_applicant_in_pool` | `352-395` | `computeIsApplicantInPool` | **Ported** for one applicant, verified with `test_compute_and_search_is_applicant_in_pool` (`test_recruitment.py:165-255`): A, B, G, H are directly linked; C, D, E indirectly by email, phone and LinkedIn; F is out. The search rows are inputs. |
| `_search_is_applicant_in_pool` | `396-453` | none | **Out of scope**: SQL search. |
| `_compute_day` | `455-469` | `computeDay` | **Ported**: float days from `create_date` to `date_open` and `date_closed`, or unset. Source-transcribed; no `hr_recruitment` test exists. |
| `_compute_delay` | `471-477` | `computeDelay` | **Ported**: `day_close - day_open` only when `date_open` and a truthy `day_close` exist. Source-transcribed; no `hr_recruitment` test exists. |
| `_compute_meeting_display` | `489-510` | `computeMeetingDisplay` | **Ported** for one applicant: no meeting, one meeting, or next/last meeting day. Meeting starts and `today` are inputs; translated labels are returned as English descriptors. No `hr_recruitment` test exists. |
| `_compute_application_status` | `512-522` | `computeApplicationStatus` | **Ported**: refused, archived, hired, ongoing, in that priority. Source-transcribed. |
| `_search_application_status` | `523-539` | none | **Out of scope**: search domain. |
| `_compute_company` | `580-588` | `computeCompany` | **Ported**, verified with `test_email_application_multi_company` (`test_recruitment_process.py:144-158`) and `test_email_application_department_with_no_company` (`:160-203`). The environment company is an input. |
| `_compute_department` | `590-593` | `computeDepartment` | **Ported**, verified with the department assertion in `test_email_application_department_with_no_company` (`test_recruitment_process.py:201`). |
| `_compute_stage` | `595-608` | `computeStage` | **Ported**, verified for the New stage from the job in `test_00_recruitment_process` (`test_recruitment_process.py:66-67`). Stage search rows are inputs; the sequence order and limit are applied by the port. |
| `_compute_recruiter` | `610-613` | `computeRecruiter` | **Ported**: the applicant recruiter is the job recruiter. Verified for job-to-applicant propagation in `test_update_recruiter_for_ongoing_application` (`test_recruitment_interviewer.py:144-165`); the stored/hired-record behavior in that test is not ported. |
| `_compute_date_closed` | `620-626` | `computeDateClosed` | **Ported**: a hired stage stamps `now` once; leaving it clears the date. `test_target_on_application_hiring` (`test_recruitment.py:273-300`) moves an applicant through a hired stage. |
| `_compute_display_name` | `950-955` | `computeDisplayName` | **Ported**: with `show_partner_name` the name is `partner_name`; otherwise the ORM default over `_rec_name = partner_name`. Both branches coincide for this model. |
| `create`, `write`, `copy_data`, `message_new`, `_message_post_after_hook`, `create_employee_from_applicant`, wizard and action methods | `246-1129` | none | **Out of scope**: mail templates, calendar event creation, kanban, wizards and ORM/DML. |

## Verified versus unknown

**Verified** by `packages/addon-hr-recruitment/tests/` (97 tests across 11
files): talent pool membership and counts, application counts including
archived/refused rows, partner contact values, day/delay/date-closed/meeting
display, company/department/stage/recruiter propagation, application status
and display name. Expected values are transcribed from the Odoo source, and
the pool, application-count, company, department, stage and recruiter cases
also follow the cited Odoo tests. No differential run against a live Odoo is
included in this slice.

**Unknown**:

- ORM compute/store/depends wiring and recompute order beyond the documented
  dependencies; multi-record recordsets (the ports decide one record).
- Context-dependent values (`show_partner_name`, `lang`, `active_test`),
  company-dependent fields and access rights.
- The searches behind `_get_similar_applicants_domain`,
  `_search_is_applicant_in_pool` and `_search_application_status`; their rows
  are inputs.
- Phone formatting (`phone_validation`, `phonenumbers`, the country of the
  record or company); only the fallback to `partner_phone` is ported.
- Translations of the meeting labels and of Odoo's messages.
- Stored behavior: `recruiter_id` and `date_closed` are stored, readonly
  computes, so Odoo keeps values on hired records where the pure compute would
  return the job recruiter or clear the date.
- Mail templates, calendar event creation, kanban, attachments, partners,
  wizards and DML.

## Intentional differences

- Odoo's empty recordset or `False` is `null`; ids are opaque `bigint`.
- A falsy phone/date field is `null` instead of `False`.
- Checks return a message or `null` instead of raising
  `UserError`/`ValidationError`; messages are descriptors, not Odoo's full
  translated report.
- Searches and `_read_group` results are inputs, not ORM calls.
- Datetime values are `Date` instants; date-only values are `YYYY-MM-DD`
  strings. The meeting display takes the UTC calendar day of a start, as
  Python's `datetime.date()` does on Odoo's naive UTC datetimes.
- Functions return values for one record instead of assigning fields in place
  on a recordset.

## Evidence

- `odoo-old/addons/hr_recruitment/models/hr_applicant.py`
- `odoo-old/addons/hr_recruitment/tests/test_recruitment.py`,
  `test_recruitment_process.py`, `test_recruitment_interviewer.py`,
  `test_recruitment_talent_pools.py`
- `odoo-old/addons/phone_validation/models/models.py` and
  `odoo-old/addons/phone_validation/tools/phone_validation.py`
- `odoo-old/odoo/orm/models.py` (display name default)
- The HR schema in `packages/pkg-db/prisma/models/hr/hr.prisma`
- The tests under `packages/addon-hr-recruitment/tests/`