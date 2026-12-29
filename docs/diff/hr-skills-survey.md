# HR skills survey certification

## Scope

Odoo 20 `hr_skills_survey` ("Skills Certification", depends on `hr_skills`
and `survey`) turns a passed certification survey into an employee resume
line: it extends `hr.resume.line` (certification link, expiration status),
`survey.survey` (a validity in months) and `survey.user_input` (create or
update the line when the input is marked done). The addon's `models/` folder
(including `__init__.py`) is 111 lines: `hr_resume_line.py` (27),
`survey_survey.py` (12), `survey_user.py` (66) and `__init__.py` (6). The
addon has no JavaScript.

The behavior lives in `packages/addon-hr-skills-survey` (entry point
`index.ts`, implementation private under `lib/`). The addon tier is declared
in `.dependency-cruiser.cjs`: tier 3, above `addon-hr` (tier 2).
`package.json` declares `@odoo/addon-hr` for the `CalendarDate` type; no
other package is imported.

The storage already exists: the `hr_skills_survey` sidecars of
`hr.resume.line` (`survey_id`, `expiration_status`) and `survey.survey`
(`certification_validity_months`) are in
`packages/pkg-db/prisma/models/hr_skills_survey/sidecars.prisma`, and the
migration `t10_hr_skills_survey__survey_sidecars` carries the closed
`expiration_status` CHECK. Storage is not behavior.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/hr_skills_survey/` unless stated otherwise).
"Ported" means the pure body is in `addon-hr-skills-survey` and unit-tested
against plain values; it does not mean the ORM wiring, the searches, the
database, the translations or the views are ported. There is no differential
run against a running Odoo in this slice.

## Method mapping

### `hr.resume.line` (`hr_resume_line.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| field `department_id` | `11` | none | **Out of scope**: related stored many2one; the column is in the pkg-db sidecar. |
| field `survey_id` | `12` | none (input `surveyId` of the plan) | **Out of scope**: many2one storage; the plan carries the id. |
| field `expiration_status` | `13-16` | `EXPIRATION_STATUS_SELECTION` | **Ported**: the selection map in declaration order (`expired`, `expiring`, `valid`). Evidence: no Odoo test asserts it; `tests/expiration.test.ts` checks the map. |
| `_compute_expiration_status` | `18-27` | `computeExpirationStatus` | **Ported**: the default is `valid` (also for an empty end date); an end date today or earlier is `expired`; one whose three-months-earlier date is today or earlier is `expiring`, with dateutil's month-end clamping. `today` is `fields.Date.context_today(self)`, the user's timezone date, and is an input. Evidence: no Odoo test asserts it; `data/hr_resume_demo.xml` labels one line valid, one expiring and one expired, and `tests/expiration.test.ts` derives the cases from the source. |

### `survey.survey` (`survey_survey.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| field `certification_validity_months` | `9-12` | `CERTIFICATION_VALIDITY_MONTHS_DEFAULT` | **Ported** for the default: an Integer without a default reads as 0, "certifications that never expire". The month arithmetic the help documents is `computeCertificationDateEnd`. **Out of scope**: the column (pkg-db sidecar), the label, the help text and the view. Evidence: `test_certification_flow.py:24,68,71-81,87,105` exercise the values. |

### `survey.user_input` (`survey_user.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_mark_done` | `13-66` | `planCertificationResumeLines`, `computeCertificationDateEnd`, `CERTIFICATION_RESUME_LINE_TYPE_XMLID` | **Ported** as a plan: the passed-certification filter (`survey_id.certification and scoring_success`, :21), the partner grouping (:22), the per-employee concatenation of its related partners' inputs (:28-34), the existing lines grouped by (employee, survey) (:36-43), the line values (`name` title, server `today`, `date_end` = `today + relativedelta(months=validity)` or null, plain description, line type, survey id, :48-61) and the write of every line of an existing group or a create (:62-65). Survey order per employee is the first occurrence, like the `survey_id` recordset. **Gaps**: the employee search (`work_contact_id`/`user_id.partner_id in`, :23-27), the resume-line search `Domain.OR` (:36-41), `env.ref` (:44), `create`/`write` (:62-66), `html2plaintext` (:58) and the `super()._mark_done()` (:19). Evidence: `test_resume_line_creation_with_user` :41-105 (creation :60-68, update loop :69-81, batch :83-105) and `test_resume_line_creation_employee_without_user` :107-128; the description assertions (:64, :82, :102, :104, :124) are the stored Html value (a Gap, see below). |

## Gaps

- The ORM searches: the `hr.employee` search on work contact or user partner
  (:23-27) and the `hr.resume.line` `Domain.OR` search (:36-41). The plan takes
  their results as inputs.
- The DML: `hr.resume.line.create` and `write` (:62-66), and the
  `super()._mark_done()` (:19).
- `env.ref('hr_skills_survey.resume_type_certification')` (:44): the caller
  resolves the xmlid (the constant names it) and may pass a null id.
- `html2plaintext(survey.description)` (:58): the plan takes the plaintext.
  The Odoo test compares the stored Html (`Markup('<p>Description</p>')`):
  the Html field sanitizes bare text into a paragraph, so the port returns the
  plaintext `Description` and leaves the Html storage to the caller.
- `fields.Date.context_today` (:21, :47): `today` is an input, so the
  timezone of the user is the caller's.
- Field storage: the related `department_id`, the `survey_id` many2ones, the
  stored compute `expiration_status` and `certification_validity_months`
  (already in pkg-db), plus the selection `ondelete` behavior.
- Views (`hr_templates.xml`, `survey_survey_views.xml`), data
  (`hr_resume_data.xml`, `hr_resume_demo.xml`), translations and access
  rules.
- No differential run against a live Odoo registry.

## Unknown

- ORM compute/store/depends wiring and the recompute trigger of
  `expiration_status`.
- The exact Html sanitization of the stored description (the port stops at
  the plaintext).
- Translation lookup: the English source strings are returned.

## Intentional differences

- Odoo's `False` is `null` (dates, many2one ids); ids are `bigint`.
- The plan returns values instead of performing DML; an update carries every
  line id of its (employee, survey) group.
- `descriptionPlaintext` is an input.
- `planCertificationResumeLines` throws an `Error` for a user input whose
  survey is missing from `surveys`; Odoo's ORM would raise a `MissingError`
  reading `survey_id`.

## Verified versus unknown

**Verified** by `packages/addon-hr-skills-survey/tests/` (27 tests across 3
files): the expiration selection map; the expiration status for an empty end
date, today or past, within three months, the exact boundary and month-end
clamping; the validity default; the certification end date for 0, 1, 3, 6, 9
and negative months, with month-end clamping and year wrap; the resume-line
plan (creation for an employee with a user or only a work contact, failed and
non-certification inputs, an unrelated partner, redo as an update, zero
validity clearing the end date, a multi-line group, a two-certification
batch, a repeated survey, two employees sharing a partner, another survey's
existing line, a missing line type, an unknown survey).

**Unknown**: everything listed under Unknown above.

## Evidence

- Odoo 20 at `67611077d3ee`:
  `addons/hr_skills_survey/models/hr_resume_line.py:11-27`,
  `survey_survey.py:9-12`, `survey_user.py:13-66`;
  `addons/hr_skills_survey/tests/test_certification_flow.py:41-128`;
  `addons/hr_skills_survey/data/hr_resume_data.xml`, `hr_resume_demo.xml`;
  `addons/hr/models/hr_employee.py:1458-1466` (`_get_related_partners`);
  `odoo/tools/mail.py:617-693` (`html2plaintext`), dateutil `relativedelta`.
- Rewrite tests: `packages/addon-hr-skills-survey/tests/`.
