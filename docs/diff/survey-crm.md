# Survey CRM

## Scope

Odoo 20 `survey_crm` is the bridge between `survey` and `crm`: it flags
lead-generating answers and questions, creates a `crm.lead` from the answers
of a submitted survey, builds the HTML answer description, shows the survey's
leads, and seeds the Lead Qualification survey template. This slice ports its
pure behavior into `packages/addon-survey-crm`, with `lib/` private and one
entry point, `index.ts`. Tests import only that entry point.

The package imports `@odoo/addon-survey`: `getAnswerValue` for the answer
value dispatch of the description, and the `Domain`, `Id`, `QuestionType`,
`SurveyType`, `ProgressionMode` and `QuestionsLayout` types. In
`.dependency-cruiser.cjs` it sits in tier 4, the first tier above
`addon-survey` (tier 3).

Out of scope: models, tables, fields, views, demo and translation data, assets,
QWeb, controllers, actions and ORM/DML (create/write, `_read_group`,
`_for_xml_id`, `doAction`). A recordset is one plain value in the port: the
caller loads the records and supplies relations as ids, and a Python `False`
is `null`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`, `addons/survey_crm/` unless stated otherwise.

"Ported, verified" means the pure body is in `addon-survey-crm` and a unit
test asserts it; it is not a differential claim against a running Odoo.

## Method mapping

### `models/survey_question.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_generate_lead` | `:12-16` | `computeQuestionGenerateLead` | **Ported, verified**: a `simple_choice`, `multiple_choice` or `matrix` question with at least one lead-generating suggested answer. Evidence: `tests/lead-generation.test.ts`, 6 tests; the Odoo test asserts q01 and q02 true and q03 and q04 false (`tests/test_survey_crm.py:64-67`). |
| `survey_type` related field | `:7` | none | **Out of scope**: an ORM related field on `survey_id.survey_type`; the type is a plain input of the computes. |
| `generate_lead` field | `:8-10` | `computeQuestionGenerateLead` | **Ported** for the compute; the stored field, cache and help text are **out of scope** (storage). |

### `models/survey_question_answer.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `generate_lead` field | `:6-7` | none | **Out of scope**: a stored boolean. It is an input of `computeQuestionGenerateLead` (`suggestedAnswersGenerateLead`) and of the template values. |

### `models/survey_survey.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_generate_lead` | `:15-19` | `computeSurveyGenerateLead` | **Ported, verified**: a `survey`, `live_session` or `custom` survey with at least one lead-generating question. Evidence: `tests/lead-generation.test.ts`, 5 tests. |
| `_compute_lead_count` | `:21-28` | `computeLeadCount` | **Ported, verified**: the `_read_group` rows keyed by `utm_reference`, 0 when absent, a duplicate reference keeping the last row as `dict(rows)` does. Evidence: `tests/lead-generation.test.ts`, 4 tests. Gap: the aggregate query and the field assignment are the caller's. |
| `action_end_session` | `:30-36` | `filterUserInputsSinceSessionStart`, `planLeadCreation` | **Ported, verified** for the decisions: the inputs created since the session start, then the lead plan. Evidence: `tests/lead-creation.test.ts`, 1 test. Gaps: the parent action and the lead creation are the caller's. |
| `action_survey_see_leads` | `:38-51` | `computeSurveyLeadsAction`, `computeSurveyLeadsDomain`, `computeSurveyLeadsActionContext` | **Partial, verified**: the `utm_reference` domain, the forced `create: false` context merge and their combination. Evidence: `tests/lead-actions.test.ts`, 5 tests. Gaps: the `ir.actions.actions._for_xml_id` lookup, the `ast.literal_eval` of the action context string and the action record are **out of scope** (data and ORM). |
| `generate_lead`, `lead_count`, `team_id` fields | `:9-13` | `computeSurveyGenerateLead`, `computeLeadCount`, `SurveyLeadContext` | **Ported** for the three computes; the stored fields and the many2one are **out of scope** (storage). `team_id` is a caller input of the lead values. |

### `models/survey_user_input.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_mark_done` | `:11-28` | `shouldCreateLeadsOnDone` | **Ported, verified**: only a `survey`, `live_session` or `custom` survey creates leads on submission. Evidence: `tests/lead-creation.test.ts`, 2 tests. Gaps: the parent call and the lead creation are the caller's. |
| `_create_leads_from_generative_answers` | `:30-46` | `filterUserInputsGeneratingLeads`, `groupUserInputsBySurvey`, `planLeadCreation` | **Ported, verified**: keep the inputs with a lead-generating suggested answer, group by survey in first-appearance order, and prepare one merged value dict per input (the survey values win a collision, as Python's `|` does). Evidence: `tests/lead-creation.test.ts`, 8 tests. Gaps: `crm.lead.create` and the `lead_id` write-back are the caller's. |
| `_prepare_common_survey_lead_values` | `:48-66` | `computeCommonSurveyLeadValues` | **Ported, verified**: the survey source, `utm_reference`, assigned team, `opportunity` type, and the salesperson (survey responsible when in the team, else the team leader, else nobody). Evidence: `tests/lead-values.test.ts`, 4 tests. Gaps: the ids and the `utm_source_survey` record are caller inputs. |
| `_prepare_user_input_lead_values` | `:68-94` | `computeUserInputLeadValues` | **Ported, verified**: participant name (partner name, else mail, else nickname, else public mail, else "New"), the survey or live-session title, the contact name, and the partner or email link. Evidence: `tests/lead-values.test.ts`, 7 tests; the Odoo test asserts the title, partner, email and contact name (`tests/test_survey_crm.py:104,119-124`). Gap: translations are not ported. |
| `_prepare_lead_values_from_user_input_lines` | `:96-215` | `prepareLeadDescription`, `escapeHtml` | **Ported, verified**: the five documented description formats (suggested answers, matrix rows and comments, long text, other types, skipped), the nickname and public mail collection, and HTML escaping. Evidence: `tests/lead-description.test.ts`, 10 tests; the Odoo test asserts the four-question description (`tests/test_survey_crm.py:107-116`). Gaps: Markup is modelled as escaped strings and a null answer renders empty instead of Python `False`. |
| `action_redirect_lead` | `:217-223` | none | **Out of scope**: an action lookup, a view reference and a `res_id` on the lead; no pure decision besides the lead id. |
| `lead_id` field | `:8` | none | **Out of scope**: a stored many2one to `crm.lead`. |

### `models/templates/survey_survey.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `get_survey_templates_data` | `:8-17` | `mergeSurveyTemplatesData`, `LEAD_QUALIFICATION_TEMPLATE_DATA` | **Ported, verified**: the parent dict plus the Lead Qualification entry (description, icon, key, title). Evidence: `tests/survey-template.test.ts`, 3 tests. No Odoo test covers it. |
| `_get_survey_template_values` | `:19-22` | `isLeadQualificationTemplate` | **Ported, verified**: only the `lead_qualification` key dispatches to the new defaults; the parent delegation is the caller's. Evidence: `tests/survey-template.test.ts`, 1 test. |
| `_prepare_lead_qualification_template_values` | `:24-95` | `prepareLeadQualificationTemplateValues` | **Ported, verified**: the survey title, type, progression, layout, team from `default_team_id`, done description, and four question defaults whose three choice questions each generate a lead (1, 2 and 2 flagged answers). Evidence: `tests/survey-template.test.ts`, 5 tests. Gap: the `(0, 0, values)` commands wrapping `question_and_page_ids` are the caller's. |

### `static/src/components/lead_generation_dropdown/crm_lead_gen_element.js`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `setup` patch | `:9-17` | `findSurveyDropdownElement`, `prepareSurveyLeadGenerationElement` | **Ported, verified**: find the `base.module_survey` element and give it the click handler, the installed status and the `survey.survey` model, without mutating the input. Evidence: `tests/lead-generation-dropdown.test.ts`, 3 tests. Gaps: the `patch` and the dropdown state are browser services. |
| `createLeadGenerationSurvey` | `:18-30` | `computeLeadGenerationSurveyContext` | **Partial, verified**: the `default_team_id` context forwarding. Evidence: `tests/lead-generation-dropdown.test.ts`, 2 tests. Gaps: the ORM call and `doAction` are the caller's. |

## Gaps

- **ORM fields and storage**: every field added by the addon
  (`survey.question.survey_type`, `survey.question.generate_lead`,
  `survey.question.answer.generate_lead`, `survey.survey.generate_lead`,
  `lead_count`, `team_id`, `survey.user_input.lead_id`) is out of scope. The
  computes are ported; the schema is in the storage maps.
- **Database work**: `_read_group` for the lead count, `crm.lead.create`, the
  `lead_id` write-back and the `utm.mixin._utm_ref` record lookup are the
  caller's.
- **Action data**: the `crm.crm_lead_all_leads` and
  `crm.crm_lead_opportunities` actions, the `crm.crm_lead_view_form` view, the
  `ast.literal_eval` of the action context string and `res_id` are out of
  scope.
- **Translations**: `_()` strings are English in the port.
- **Markup**: the description is a plain escaped string; `Markup` is not
  modelled. A null answer value renders as an empty string, where Odoo would
  print `False`, and a missing matrix column renders empty instead of
  `None`.
- **Multi-survey batch quirk**: `_prepare_common_survey_lead_values` tests team
  membership against `self.survey_id` (every survey of the input batch), not
  the survey being valued. The port takes the responsible user's team ids as
  one caller input, so a caller with several surveys must pass the batch
  union to reproduce it.
- **Frontend**: the dropdown component, `MODULE_STATUS`, the ORM call and
  `doAction` are browser services; only the element values and context are
  ported.
- **No Odoo test** covers the template data, the dropdown patch, the action
  values or the matrix/comment description branches; their evidence is the
  pinned source and the listed unit tests.