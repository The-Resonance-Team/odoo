# HR recruitment job and talent pool

## Scope

Odoo 20 `hr_recruitment` extends `hr.job` with applicant counts, recruiter
defaults and favorites, documents, alias defaults, the company partner, the
first stage and a salary onchange; `hr.talent.pool` is a `mail.thread` model
with a talent count compute and field defaults.

The rewrite's storage exists for `hr.job` (`HrJob` in
`packages/pkg-db/prisma/models/hr/hr.prisma`) and for `hr.talent.pool`
(`HrTalentPool`, with the applicant and category relation tables, in
`packages/pkg-db/prisma/models/hr_recruitment/hr_recruitment.prisma`).
Storage is not behavior. This slice adds
the pure behavior in `packages/addon-hr-recruitment`: one root entry point,
`packages/addon-hr-recruitment/index.ts`, with `lib/` private. Tests import
only that root file. The addon depends on `addon-hr` (it reuses the
`isRecruiterEligible` predicate) and sits in tier 3 of
`.dependency-cruiser.cjs`, above `addon-hr` (tier 2).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`, `addons/hr_recruitment/models/hr_job.py` and
`hr_talent_pool.py` unless stated otherwise.

"Ported" means the pure body is in `addon-hr-recruitment` and unit-tested; it
does not mean the ORM wiring is ported. The ORM searches, `_read_group` calls,
SQL, mail and record writes stay in the caller.

## Method mapping

### `hr.job` recruitment extension (`hr_job.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_default_address_id` | `16-22` | `computeDefaultAddressId` | **Ported**, verified for a last used job address, a last used job without an address (null, no fallback) and no last used job (company partner). |
| `_address_id_domain` | `24-27` | none | **Out of scope**: UI domain over partner types and companies. |
| `_get_default_favorite_recruiter_ids` | `29-31` | `getDefaultFavoriteRecruiterIds` | **Ported**, verified for an employee and for a user without one. Odoo's `(6, 0, ids)` command is the caller's write format. |
| `_recruiter_domain` | `33-42` | `isRecruitmentRecruiterEligible` | **Ported** as a predicate over the user, its share flag and its groups. It extends `isRecruiterEligible` from `addon-hr` (`hr_job.py:13-17`) with the m2m group intersection. |
| `expected_employees`, `no_of_employee` fields | `44-45` | `computeJobEmployees` (`addon-hr`) | **Ported in `addon-hr`**: the recruitment extension only re-declares the fields with groups; the base `_compute_employees` is already ported. No new behavior here. |
| `recruiter_id` field | `47` | `checkJobCompany` (`addon-hr`), `isRecruitmentRecruiterEligible` | **Ported in `addon-hr`** for `check_company`; the recruitment domain is the row above. |
| field declarations | `44-109` | none | **Out of scope**: schema, groups, tracking, mail alias and activity fields. The computed fields are mapped in their own rows. |
| `_compute_no_of_hired_employee` | `111-124` | `computeNoOfHiredEmployee` | **Ported**, verified for closed active and archived applications and for an open one. The domain spells out both active values, so no active test applies. |
| `_compute_activities` | `126-151` | none | **Out of scope**: SQL over mail activities. |
| `_compute_extended_interviewer_ids` | `153-164` | `computeExtendedInterviewerIds` | **Ported**, verified for the union and deduplication across applicants, a job with none and an archived applicant. The port sorts the ids; a Python set has no order. |
| `_compute_is_favorite` | `166-168` | `computeIsFavorite` | **Ported**, verified for a favorite, a non-favorite and a user without employee. |
| `_inverse_is_favorite` | `170-183` | `planFavoriteRecruiterWrites` | **Ported** as a write plan, verified for the link/unlink partition, no employee and duplicate jobs. The sudo writes are the caller's. |
| `_compute_sql_is_favorite` | `185-192` | none | **Out of scope**: SQL expression. |
| `_compute_document_ids` | `194-210` | none | **Gap**: attachment grouping per job and document count not ported. |
| `_compute_all_application_count` | `212-222` | `computeAllApplicationCount` | **Ported**, verified for an active application, an archived refused one and an archived one without refuse reason. |
| `_compute_application_count` | `224-228` | `computeApplicationCount` | **Ported**, verified per job with the default active test and the zero default. |
| `_compute_open_application_count` | `230-237` | `computeOpenApplicationCount` | **Ported**, verified for an open stage, a hired stage, a missing stage (SQL `NOT IN` excludes NULL) and an archived application. |
| `_compute_employee_count` | `239-252` | `computeEmployeeCount` | **Ported**, verified for the company filter, a missing company and an archived employee. |
| `_get_first_stage` | `254-259` | `getFirstStage` | **Ported**, verified for a generic stage, a job-specific stage, the lowest sequence across both and a sequence tie (input order; the SQL order has no tie-break). |
| `_compute_new_application_count` | `261-294` | none | **Out of scope**: SQL over stages and companies. `computeOldApplicationCount` takes its result as an input. |
| `_compute_applicant_hired` | `296-304` | `computeApplicantHired` | **Ported**, verified for a hired stage, another stage, a missing stage and an archived application. |
| `_compute_old_application_count` | `306-309` | `computeOldApplicationCount` | **Ported**, verified for a positive and a negative difference. |
| `_alias_get_creation_values` | `311-322` | `computeAliasDefaults` | **Ported** for the pure defaults update: job, department, company (department company else job company) and recruiter, keeping the existing defaults. `alias_model_id`, the `ast.literal_eval` parsing and the alias write are the caller's. |
| `_onchange_salary` | `324-327` | `computeSalaryRange` | **Ported**, verified for inverted, ordered and equal bounds. |
| `_compute_company_partner_id` | `329-332` | `computeCompanyPartnerId` | **Ported**, verified for the job company partner, the current company fallback and neither. |
| `create` | `334-343` | `getDefaultFavoriteRecruiterIds` | **Out of scope**: DML, interviewer group creation and sudo writes. The pure favorite default is ported. |
| `write` | `345-386` | `computeAliasDefaults` | **Out of scope**: DML, mail subscriptions and alias sync. The pure alias defaults are ported. |
| `_creation_subtype` | `388-389` | none | **Out of scope**: mail subtype. |
| `_get_accessible_applicants` | `391-392` | none | **Out of scope**: access rules. |
| `action_open_attachments`, `action_open_activities`, `action_open_employees`, `action_job_add_applicants` | `394-425`, `454-488` | none | **Out of scope**: UI actions. |
| `_action_load_recruitment_scenario` | `427-452` | none | **Out of scope**: data loading. |

The applicant counts on the base `hr.job` (`expected_employees`,
`no_of_employee`) stay in `addon-hr`; this addon does not duplicate them. The
`no_of_recruitment` target adjustment on hiring lives in
`hr_applicant.py:687-694` (applicant write), outside this slice.

### `hr.talent.pool` (`hr_talent_pool.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_default_color` | `12-13` | `getDefaultTalentPoolColor` | **Ported**: `randint(1, 11)` mapped from a caller-supplied uniform draw, clamped to 1..11. |
| `active` | `15` | none | **Out of scope**: schema default `True`. |
| `name` (`required=True`) | `16` | `checkTalentPoolName` | **Ported**, verified for empty, null, undefined and non-empty titles. The ORM's generic required-field report is replaced by a short descriptor. |
| `company_id` default | `17-22` | `getTalentPoolDefaults` | **Ported** for the current company default; tracking is the caller's. |
| `pool_manager` default | `23-31` | `getTalentPoolDefaults` | **Ported** for the current user default; the user domain and tracking are the caller's. |
| `talent_ids` | `32` | none | **Out of scope**: m2m storage. |
| `no_of_talents` / `_compute_talent_count` | `33-37`, `47-53` | `computeTalentCount` | **Ported**, verified with the `test_talent_pool_count` data (a talent in two pools, a second talent in one) and with an archived talent. A talent in two pools counts in both, and every pool defaults to 0. |
| `description` | `38` | none | **Out of scope**: Html storage. |
| `color` default | `39` | `getDefaultTalentPoolColor` | **Ported** through `getTalentPoolDefaults`. |
| `categ_ids` | `40-45` | none | **Out of scope**: m2m storage. |
| `action_talent_pool_add_talents` | `55-64` | none | **Out of scope**: UI action. |

### `hr.applicant` talent-pool check (`hr_applicant.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_check_talent_pool_required` | `167-171` | `checkTalentPoolRequired` | **Ported**, verified with `test_recruitment_talent_pools.py::test_talent_must_have_at_least_one_pool` (`:380-389`): a talent (its `pool_applicant_id` is itself) without any pool is rejected with Odoo's message, one pool passes, and an application linked to another talent or to no talent is not constrained. The constraint runs on `talent_pool_ids` and `pool_applicant_id` writes; the caller raises the `ValidationError`. |

## Verified versus unknown

**Verified** by `packages/addon-hr-recruitment/tests/`: the per-job applicant,
all, open, hired, closed and employee counts with the zero default and the
active-test cases; the old-application difference; the extended interviewer
union; the recruiter predicate, favorite default, favorite compute and
favorite write plan; the company partner fallback, alias defaults, first
stage selection (including the default stage data), default address and
salary swap; the talent count per pool, the color draw, the required title and
the talent-pool required check. Expected values are transcribed from the Odoo
source; the talent count case follows the data of
`test_recruitment.py::test_talent_pool_count` and the required-check case
`test_recruitment_talent_pools.py::test_talent_must_have_at_least_one_pool`.
No differential run against a live Odoo is included in this slice.

**Unknown**: ORM compute/store/depends wiring and recompute triggers, the
per-call `active_test` context (the port follows the default rule of
`odoo/orm/models.py:4896-4906`: the active test is added unless the domain
mentions `active`, and each function documents which case it applies),
multi-record recordsets, context and company-dependent values, translations,
SQL constraints, unique indexes and the PostgreSQL schema, access rules and
record rules, `mail.thread` chatter and alias behavior, the documents
compute, the SQL computes, DML and UI actions.

Evidence: `odoo-old/addons/hr_recruitment/models/{hr_job,hr_talent_pool,hr_applicant,hr_recruitment_stage}.py`,
`odoo-old/addons/hr_recruitment/tests/{test_recruitment,test_recruitment_interviewer,test_recruitment_talent_pools}.py`,
`odoo-old/addons/hr/models/hr_job.py`, the HR schema in
`packages/pkg-db/prisma/models/hr/hr.prisma` and the tests under
`packages/addon-hr-recruitment/tests/`.

## Intentional differences

- Odoo's empty recordset or `False` many2one is `null`; ids are opaque
  `bigint` values.
- The count functions take the row set and apply the Odoo domain themselves
  instead of receiving `_read_group` aggregates; the caller still runs the
  search.
- `checkTalentPoolName` returns a descriptor instead of the ORM's generic
  required-field report.
- `getDefaultTalentPoolColor` takes a uniform draw instead of calling
  `randint`; the caller owns the random source.
- `computeExtendedInterviewerIds` returns sorted ids because Odoo builds the
  list from a Python set, which has no order.
- `getFirstStage` keeps the input order on a sequence tie; the SQL order does
  not define one.
- `computeAliasDefaults` keeps the snake_case alias keys and uses `??` where
  Odoo uses `or` (ids are positive, so the two agree).
- `planFavoriteRecruiterWrites` returns plain id lists instead of
  `Command` tuples; the caller writes them.
