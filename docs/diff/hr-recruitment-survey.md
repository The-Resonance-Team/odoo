# HR recruitment survey

## Scope

Odoo 20 `hr_recruitment_survey` (Hr Recruitment Interview Forms) extends
`hr.applicant`, `hr.job`, `survey.survey`, `survey.user_input` and the
`survey.invite` wizard with interview forms for job positions, and adds one
controller retry value. It has no JavaScript assets. This slice ports its pure
behavior into `packages/addon-hr-recruitment-survey`, a single root entry point
(`index.ts`) with `lib/` private; tests import only the root file. The package
imports `@odoo/addon-survey` (survey user types, the base survey-type compute,
email formatting and URL joining) and sits in tier 4 of `.dependency-cruiser.cjs`,
above `addon-survey` (tier 3).

The ORM models, fields, tables, controllers, views, data, security and i18n are
not ported: the addon is pure decision code over recordsets, so the port takes
plain values and leaves searches, creates, writes, `message_post`, mail sending
and action dispatch to the caller. Storage-backed behavior is listed as a Gap
below.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; paths below are relative to
`addons/hr_recruitment_survey/` unless stated otherwise.

"Ported" means the pure body is in `addon-hr-recruitment-survey` and
unit-tested; it does not mean the ORM wiring, the access rights or the HTTP
flow is ported.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `hr.applicant.survey_id` (related) | `models/hr_applicant.py:13` | — | **Gap**: ORM field (Many2one related to `job_id.survey_id`). |
| `hr.applicant.response_ids` | `models/hr_applicant.py:14` | — | **Gap**: ORM field (One2many to `survey.user_input.applicant_id`). |
| `_expire_survey_user_inputs` | `models/hr_applicant.py:16-20` | `planExpiredSurveyAnswers` | **Ported, verified**: the answers of the given applicants in state `new`/`in_progress` are selected and get `now` as deadline; the search and sudo write are the caller's. Verified by `tests/applicant-survey.test.ts`, including the scope expectation of `tests/test_recruitment_survey_link_expiration.py:94-108` (only that applicant's answers expire). |
| `write` | `models/hr_applicant.py:22-26` | `shouldExpireApplicantAnswers({ event: 'write' })` | **Ported, verified** for the decision: a write expires only when the new stage is a hired stage. The browse and super write are the caller's. Verified by `tests/applicant-survey.test.ts`; the hire case is `tests/test_recruitment_survey_link_expiration.py:63-72`. |
| `_unlink_cancel_user_inputs` | `models/hr_applicant.py:28-30` | `shouldExpireApplicantAnswers({ event: 'unlink' })` | **Ported, verified**: unlink always expires. The unlink itself is the caller's. Verified by `tests/applicant-survey.test.ts`; `tests/test_recruitment_survey_link_expiration.py:74-84`. |
| `action_archive` | `models/hr_applicant.py:32-35` | `shouldExpireApplicantAnswers({ event: 'archive' })` | **Ported, verified**: archive always expires; the super archive is the caller's. Verified by `tests/applicant-survey.test.ts`; `tests/test_recruitment_survey_link_expiration.py:51-61`. |
| `action_print_survey` | `models/hr_applicant.py:37-55` | `selectPrintSurveyAnswer` | **Ported, verified** for the answer choice: the newest completed answer of the job survey, else the newest answer, else none (print the survey form). Building the action and setting `target='new'` are the caller's. Verified by `tests/applicant-survey.test.ts`; Odoo's `tests/test_recruitment_survey.py:163-174` asserts the chosen answer token in the URL through the ORM. |
| `action_send_survey` | `models/hr_applicant.py:57-98` | `checkApplicantName`, `buildSendSurveyContext`, `planSendSurveyAction` | **Ported, verified** for the name error, the wizard context and the action dict. Partner creation (`:69-73`), `survey_id.check_validity()` (`:75`, addon-survey `checkValidity`) and the action dispatch are Gaps below. Verified by `tests/applicant-survey.test.ts`. |
| `hr.job.survey_id` | `models/hr_job.py:9-11` | — | **Gap**: ORM field. |
| `action_test_survey` | `models/hr_job.py:13-16` | — | **Gap**: pure delegation to `survey.survey.action_test_survey`, no decision of its own; the survey action belongs to `addon-survey`. |
| `action_new_survey` | `models/hr_job.py:18-33` | `computeInterviewSurveyTitle`, `planNewSurveyAction` | **Ported, verified**: the survey title and the returned action. The survey create and the job write are the caller's. Verified by `tests/survey-job.test.ts`. |
| `survey.survey.survey_type` selection | `models/survey_survey.py:9` | `RECRUITMENT_SURVEY_TYPE`, `RECRUITMENT_SURVEY_TYPE_SELECTION`, `RECRUITMENT_SURVEY_TYPE_ONDELETE` | **Ported, verified**: the added value, its label and `set default` on delete. The field declaration is a Gap. Verified by `tests/survey-type.test.ts`. |
| `hr_job_ids` | `models/survey_survey.py:10` | — | **Gap**: ORM field. |
| `job_count` field | `models/survey_survey.py:11` | `computeJobCounts` | The compute is **Ported, verified**; the stored Integer field is a Gap. `read_group` is the caller's. Verified by `tests/survey-job.test.ts`. |
| `_compute_allowed_survey_types` | `models/survey_survey.py:13-19` | `computeRecruitmentAllowedSurveyTypes` | **Ported, verified**: the addon-survey base types plus `recruitment` for recruitment interviewers or survey users. The group checks and context uid are the caller's; the base compute is `addon-survey`'s `computeAllowedSurveyTypes`. Verified by `tests/survey-type.test.ts`. |
| `_compute_job_count` | `models/survey_survey.py:21-32` | `computeJobCounts` | **Ported, verified**: jobs grouped per survey, only jobs without a company or in the current companies, zero by default. The read_group is the caller's. Verified by `tests/survey-job.test.ts`. |
| `get_formview_id` | `models/survey_survey.py:34-40` | `shouldUseRecruitmentFormView`, `RECRUITMENT_SURVEY_FORM_VIEW_XMLID` | **Ported, verified** for the decision: recruitment type, access user without the survey group, and the addon view existing. The view lookup and the super call are the caller's. Verified by `tests/survey-job.test.ts`. |
| `action_survey_user_input_completed` | `models/survey_survey.py:42-48` | `planCompletedAnswersAction` | **Ported, verified**: recruitment surveys replace the domain with `survey_id.survey_type = recruitment`, other types keep the super action. The super action is the caller's. Verified by `tests/survey-job.test.ts`. |
| `action_open_jobs` | `models/survey_survey.py:50-70` | `planOpenJobsAction` | **Ported, verified**: company filtering, the list action for more than one job (with the filtered ids) and the form action otherwise, with a false res_id when no job remains. Verified by `tests/survey-job.test.ts`. |
| `survey.user_input.applicant_id` | `models/survey_user_input.py:9` | — | **Gap**: ORM field. |
| `_mark_done` | `models/survey_user_input.py:11-17` | `planMarkDoneNotifications`, `buildApplicantDoneMessage` | **Ported, verified** for the notification plan and body; `message_post` with the OdooBot author and the super `_mark_done` are the caller's. Verified by `tests/user-input.test.ts`. |
| `_prepare_retry_additional_values` | `controllers/main.py:7-12` | `prepareRetryAdditionalValues` | **Ported, verified**: the applicant id is added when the answer has one. The controller and the super values are the caller's. Verified by `tests/user-input.test.ts`. |
| wizard fields (`applicant_ids`, `survey_ids`, `single_survey_id`, `has_many_applicants`, `hide_url`, `survey_access_mode`, `survey_start_url`, `attachment_ids`, `partner_ids`, access flags) | `wizard/hr_recruitment_survey_invite.py:22-44` | — | **Gap**: ORM fields. Their computes are ported below; `attachment_ids` and `partner_ids` stay storage fields. |
| `survey_id` override (default, required) | `wizard/hr_recruitment_survey_invite.py:29` | `RECRUITMENT_INVITE_DEFAULTS` | **Ported, verified** as the default values; the field declaration is a Gap. Verified by `tests/invite-compute.test.ts`. |
| `_compute_single_survey` | `wizard/hr_recruitment_survey_invite.py:46-52` | `computeSingleSurveyId` | **Ported, verified**. |
| `_compute_has_many_applicants` | `wizard/hr_recruitment_survey_invite.py:54-57` | `computeHasManyApplicants` | **Ported, verified**. |
| `_compute_hide_url` | `wizard/hr_recruitment_survey_invite.py:59-62` | `computeHideUrl` | **Ported, verified**. |
| `_compute_survey_access_mode` | `wizard/hr_recruitment_survey_invite.py:64-70` | `computeInviteSurveyAccessMode` | **Ported, verified**. |
| `_compute_survey_start_url` | `wizard/hr_recruitment_survey_invite.py:72-78` | `computeSurveyStartUrl` | **Ported, verified**: uses `addon-survey`'s `joinUrl`, the port of `odoo.tools.urls.urljoin`. |
| `_compute_survey_users_login_required` | `wizard/hr_recruitment_survey_invite.py:80-83` | `computeSurveyUsersLoginRequired` | **Ported, verified**. |
| `_compute_survey_users_can_signup` | `wizard/hr_recruitment_survey_invite.py:85-88` | `computeSurveyUsersCanSignup` | **Ported, verified**. |
| `_partners_access` | `wizard/hr_recruitment_survey_invite.py:90-118` | `planPartnersAccessCheck` | **Ported, verified**: partners of login-only surveys that have no user produce the error message. The partner search and the `UserError` raise are the caller's. Verified by `tests/invite-access.test.ts`; `tests/test_recruitment_survey.py:130-162` exercises it through ACLs. |
| `_check_partners_access` | `wizard/hr_recruitment_survey_invite.py:120-122` | `planPartnersAccessCheck` | **Ported, verified** through the same function (constraint caller). |
| `_onchange_partner_ids` | `wizard/hr_recruitment_survey_invite.py:124-126` | `planPartnersAccessCheck` | **Ported, verified** through the same function (onchange caller). |
| `_onchange_emails` | `wizard/hr_recruitment_survey_invite.py:128-148` | `planRecruitmentEmailsOnchange` | **Ported, verified**: the login-only refusal, splitting on `[;,\n\r]+`, formatting, de-duplication and the invalid-email message. The `UserError` raise is the caller's. It reuses `addon-survey`'s `emailSplitAndFormat` and `splitEmailList`. |
| `_prepare_answers` | `wizard/hr_recruitment_survey_invite.py:150-170` | `planPrepareApplicantAnswers` | **Ported, verified** for the create plan: one new answer per applicant, partner set, attempts unchecked, applicant id written after. `_create_answer` and the write are the caller's. |
| `action_invite` | `wizard/hr_recruitment_survey_invite.py:172-187` | `buildApplicantInviteMessage` | **Ported, verified** for the chatter message. `_get_html_link` rendering, `message_post` and `super().action_invite()` (addon-survey `planInviteRecipients`) are Gaps below. |
| `_compute_subject` | `wizard/hr_recruitment_survey_invite.py:189-198` | `computeRecruitmentInviteSubject` | **Ported, verified**. |
| `_send_mail` | `wizard/hr_recruitment_survey_invite.py:200-208` | `planApplicantMailSend` | **Ported, verified** for the decisions: post only for an applicant answer, send now unless scheduled in the future. `html_sanitize`, `message_post` and `mail.send()` are the caller's. |
| `_compute_accessible_by_current_user` | `wizard/hr_recruitment_survey_invite.py:210-217` | `computeAccessibleByCurrentUser` | **Ported, verified**. |
| `_compute_all_surveys_are_recruitment` | `wizard/hr_recruitment_survey_invite.py:219-225` | `computeAllSurveysAreRecruitment` | **Ported, verified** (Python `all()` on an empty list is true). |
| `_compute_accessible_by_interviewer_user` | `wizard/hr_recruitment_survey_invite.py:227-237` | `computeAccessibleByInterviewerUser` | **Ported, verified**. |
| `_search_accessible_by_current_user` | `wizard/hr_recruitment_survey_invite.py:239-257` | `computeAccessibleSurveyIdsByCurrentUser`, `computeInviteIdsWithSurveyOutside`, `buildInviteSearchDomain` | **Ported, verified** for the domain chain: accessible surveys, invites with any survey outside, and the in/not-in domain by value; an operator other than `in` is `NotImplemented` (null). The three `_search` calls are the caller's. |
| `_search_all_surveys_are_recruitment` | `wizard/hr_recruitment_survey_invite.py:259-273` | `computeRecruitmentSurveyIds`, `computeInviteIdsWithSurveyOutside`, `buildInviteSearchDomain` | **Ported, verified** as above, with recruitment surveys as the allowed set. |
| `_search_accessible_by_interviewer_user` | `wizard/hr_recruitment_survey_invite.py:275-301` | `computeAccessibleSurveyIdsByInterviewer`, `computeInviteIdsWithSurveyOutside`, `buildInviteSearchDomain` | **Ported, verified** for the three chained searches (applications interviewed by the user, jobs interviewed or with one of those applications, surveys of those jobs) and the domain chain. |

## Gaps

The following Odoo behavior is not ported. Each is storage-backed, an ORM
field, or a record/mail/action operation that has no pure decision left once the
helpers above are extracted:

- ORM fields and schema: `hr.applicant.survey_id` and `response_ids`
  (`models/hr_applicant.py:13-14`), `hr.job.survey_id`
  (`models/hr_job.py:9-11`), `survey.survey.hr_job_ids` and `job_count`
  (`models/survey_survey.py:10-11`), `survey.user_input.applicant_id`
  (`models/survey_user_input.py:9`), and every wizard field
  (`wizard/hr_recruitment_survey_invite.py:22-44`). Tables, indexes and views
  belong to the storage layer.
- Partner creation in `action_send_survey` (`models/hr_applicant.py:69-73`):
  search/create `res.partner` with sudo.
- `survey_id.check_validity()` in `action_send_survey`
  (`models/hr_applicant.py:75`): delegated to `addon-survey`'s `checkValidity`,
  which the caller runs.
- `action_test_survey` (`models/hr_job.py:13-16`): delegates to the
  `survey.survey` action.
- The survey create/write in `action_new_survey` (`models/hr_job.py:20-23`) and
  the action dispatch of every method.
- The searches, sudo writes and `_create_answer` calls behind
  `_expire_survey_user_inputs`, `_prepare_answers` and the three `_search`
  methods, plus `message_post`, `html_sanitize` and `mail.send()`.
- The controller itself (`controllers/main.py`): only the retry value helper is
  ported.
- `action_invite`'s `_get_html_link` rendering, the `<p>` markup and the call
  to the parent invite plan.
- Views, data (`mail_template_data.xml`, demo survey/job data), security
  (`ir.access.csv`) and i18n: presentation, not behavior. The action name and
  message translations are the caller's.

## Verified versus unknown

**Verified** by `packages/addon-hr-recruitment-survey/tests/` (82 tests across
7 files): the pure functions listed above, with expected values transcribed
from the Odoo source and the pure expectations of Odoo's link-expiration and
print-survey tests. No differential run against a live Odoo is included in this
slice.

**Unknown**:

- The exact partner search order used by `_partners_access`; the port keeps
  the order of the partners the caller passes.
- The rendered HTML of `_get_html_link`, the mail template and the views; the
  port takes links as strings.
- ACL outcomes and the HTTP survey-link behavior asserted by
  `tests/test_recruitment_survey_link_permissions.py`: they depend on records,
  users and the web stack, not on these helpers.
- The `survey.survey` and `hr.job` record values read by the computes (access
  modes, companies, interviewers), which are inputs.

## Intentional differences

- Emails are de-duplicated keeping first occurrence order; Odoo iterates a
  `set`, whose order is unspecified.
- `computeJobCounts` returns rows in the given survey id order; `read_group`
  order is unspecified and Odoo assigns the values per record anyway.
- Odoo `False` for an unset id is `null` in the ports (`computeSingleSurveyId`,
  `planOpenJobsAction.res_id`).
- `action_open_jobs` keeps Odoo's action keys (`res_model`, `view_mode`,
  `res_id`) and its behavior when `job_count` is 1 but company filtering
  leaves no job (`res_id` false).
- The action and message names are English literals; translation stays with
  the caller.

## Evidence

- `odoo-old/addons/hr_recruitment_survey/models/hr_applicant.py`,
  `hr_job.py`, `survey_survey.py`, `survey_user_input.py`
- `odoo-old/addons/hr_recruitment_survey/wizard/hr_recruitment_survey_invite.py`
- `odoo-old/addons/hr_recruitment_survey/controllers/main.py`
- `odoo-old/addons/hr_recruitment_survey/tests/recruitment_survey_common.py`,
  `test_recruitment_survey.py`, `test_recruitment_survey_link_expiration.py`,
  `test_recruitment_survey_link_permissions.py`
- `odoo-old/addons/survey/models/survey_survey.py` (base compute and URL
  helpers) and `odoo-old/odoo/tools/urls.py` (`urljoin`)
- The tests under `packages/addon-hr-recruitment-survey/tests/`