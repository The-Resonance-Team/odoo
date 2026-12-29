// Pure part of the hr_skills_survey extension of survey.user_input.
// Source: odoo-old/addons/hr_skills_survey/models/survey_user.py
//   _mark_done :13-66
// Odoo test: odoo-old/addons/hr_skills_survey/tests/test_certification_flow.py
//   test_resume_line_creation_with_user :41-105
//   test_resume_line_creation_employee_without_user :107-128
// The employee and resume-line searches, the create/write, the xmlid
// resolution and the html2plaintext conversion stay in the caller; this file
// plans their values.

import type { CalendarDate } from '@odoo/addon-hr';

import { computeCertificationDateEnd } from './certification';

/** The line type the addon resolves: `hr_skills_survey.resume_type_certification`. */
export const CERTIFICATION_RESUME_LINE_TYPE_XMLID = 'hr_skills_survey.resume_type_certification';

/** The survey fields `_mark_done` reads. */
export interface CertificationSurvey {
  readonly surveyId: bigint;
  /** `survey.certification`. */
  readonly certification: boolean;
  /** `survey.title`. */
  readonly title: string;
  /** `survey.certification_validity_months`. */
  readonly certificationValidityMonths: number;
  /** `survey.description` after html2plaintext; '' when there is none. */
  readonly descriptionPlaintext: string;
}

/** One `survey.user_input` record of the `_mark_done` recordset. */
export interface CertificationUserInput {
  readonly surveyId: bigint;
  /** `partner_id`; null when the many2one is empty. */
  readonly partnerId: bigint | null;
  /** `scoring_success`, the stored scoring compute. */
  readonly scoringSuccess: boolean;
}

/** One `hr.employee` row the caller's search returned. */
export interface CertificationEmployee {
  readonly employeeId: bigint;
  /** `_get_related_partners()` ids (work contact and user partner), in order. */
  readonly relatedPartnerIds: readonly bigint[];
}

/** One existing `hr.resume.line` row of the caller's search. */
export interface ExistingCertificationLine {
  readonly lineId: bigint;
  readonly employeeId: bigint;
  readonly surveyId: bigint;
}

/** The values Odoo writes or creates (:53-61). */
export interface CertificationResumeLineValues {
  readonly employeeId: bigint;
  readonly name: string;
  readonly dateStart: CalendarDate;
  readonly dateEnd: CalendarDate | null;
  readonly description: string;
  readonly lineTypeId: bigint | null;
  readonly surveyId: bigint;
}

/** `existing_resume_survey.write(vals)`: every line of the (employee, survey) group. */
export interface CertificationResumeLineUpdate {
  readonly lineIds: readonly bigint[];
  readonly values: CertificationResumeLineValues;
}

export interface CertificationResumeLinePlan {
  /** `hr.resume.line.create(lines_to_create)`, in order. */
  readonly creates: readonly CertificationResumeLineValues[];
  /** The writes, in the order the employee loop reaches each group. */
  readonly updates: readonly CertificationResumeLineUpdate[];
}

export interface CertificationResumeLineInput {
  readonly userInputs: readonly CertificationUserInput[];
  readonly surveys: readonly CertificationSurvey[];
  /** The employees the search returned, in its order. */
  readonly employees: readonly CertificationEmployee[];
  /** The resume lines the search returned. */
  readonly existingLines: readonly ExistingCertificationLine[];
  /** `env.ref(...)` id; null when the reference is missing. */
  readonly lineTypeId: bigint | null;
  /** `fields.Date.context_today(self)`. */
  readonly today: CalendarDate;
}

interface PassedInput {
  readonly partnerId: bigint | null;
  readonly survey: CertificationSurvey;
}

function lineKey(employeeId: bigint, surveyId: bigint): string {
  return `${employeeId}:${surveyId}`;
}

/**
 * `_mark_done` (:13-66) for the certification branch: passed certification
 * inputs are grouped by partner, each employee concatenates the inputs of its
 * related partners, and every survey of that recordset gets one resume line
 * per employee: written on all existing lines of the (employee, survey)
 * group, created otherwise. Survey order is the first occurrence in the
 * concatenated inputs, like the survey_id recordset.
 */
export function planCertificationResumeLines(
  input: CertificationResumeLineInput,
): CertificationResumeLinePlan {
  const surveysById = new Map<bigint, CertificationSurvey>();
  for (const survey of input.surveys) surveysById.set(survey.surveyId, survey);

  const inputsByPartner = new Map<bigint | null, PassedInput[]>();
  for (const userInput of input.userInputs) {
    const survey = surveysById.get(userInput.surveyId);
    if (!survey) throw new Error(`unknown survey ${userInput.surveyId}`);
    if (!survey.certification || !userInput.scoringSuccess) continue;
    const group = inputsByPartner.get(userInput.partnerId);
    const passed = { partnerId: userInput.partnerId, survey };
    if (group) group.push(passed);
    else inputsByPartner.set(userInput.partnerId, [passed]);
  }

  const lineIdsByEmployeeSurvey = new Map<string, bigint[]>();
  for (const line of input.existingLines) {
    const key = lineKey(line.employeeId, line.surveyId);
    const lineIds = lineIdsByEmployeeSurvey.get(key);
    if (lineIds) lineIds.push(line.lineId);
    else lineIdsByEmployeeSurvey.set(key, [line.lineId]);
  }

  const creates: CertificationResumeLineValues[] = [];
  const updates: CertificationResumeLineUpdate[] = [];
  for (const employee of input.employees) {
    const employeeInputs: PassedInput[] = [];
    for (const partnerId of employee.relatedPartnerIds) {
      employeeInputs.push(...(inputsByPartner.get(partnerId) ?? []));
    }
    const seenSurveyIds = new Set<bigint>();
    for (const passed of employeeInputs) {
      const { survey } = passed;
      if (seenSurveyIds.has(survey.surveyId)) continue;
      seenSurveyIds.add(survey.surveyId);
      const values: CertificationResumeLineValues = {
        employeeId: employee.employeeId,
        name: survey.title,
        dateStart: input.today,
        dateEnd: computeCertificationDateEnd(input.today, survey.certificationValidityMonths),
        description: survey.descriptionPlaintext,
        lineTypeId: input.lineTypeId,
        surveyId: survey.surveyId,
      };
      const existing = lineIdsByEmployeeSurvey.get(lineKey(employee.employeeId, survey.surveyId));
      if (existing) updates.push({ lineIds: [...existing], values });
      else creates.push(values);
    }
  }
  return { creates, updates };
}
