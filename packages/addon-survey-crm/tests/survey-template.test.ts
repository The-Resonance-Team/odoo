// Odoo 20 source: odoo-old/addons/survey_crm/models/templates/survey_survey.py
// :8-95 (pinned 67611077d3ee). No Odoo test covers the template data.
import { describe, expect, test } from 'bun:test';

import {
  computeQuestionGenerateLead,
  isLeadQualificationTemplate,
  LEAD_QUALIFICATION_TEMPLATE_DATA,
  LEAD_QUALIFICATION_TEMPLATE_KEY,
  mergeSurveyTemplatesData,
  prepareLeadQualificationTemplateValues,
  type SurveyTemplateData,
} from '../index';

describe('the Lead Qualification template data (templates/survey_survey.py:8-17)', () => {
  test('the entry names the template and its sample icon', () => {
    expect(LEAD_QUALIFICATION_TEMPLATE_DATA).toEqual({
      description: 'Create leads when key answers are chosen',
      icon: '/survey_crm/static/src/img/survey_sample_lead_qualification.svg',
      templateKey: 'lead_qualification',
      title: 'Lead Qualification',
    });
  });

  test('it is merged into the parent template data without dropping entries', () => {
    const parent: SurveyTemplateData = {
      description: 'Parent',
      icon: '/parent.svg',
      templateKey: 'parent',
      title: 'Parent',
    };
    const merged = mergeSurveyTemplatesData({ parent });

    expect(merged.parent).toEqual(parent);
    expect(merged[LEAD_QUALIFICATION_TEMPLATE_KEY]).toEqual(LEAD_QUALIFICATION_TEMPLATE_DATA);
  });

  test('only the lead qualification key is dispatched', () => {
    expect(isLeadQualificationTemplate('lead_qualification')).toBe(true);
    expect(isLeadQualificationTemplate('parent')).toBe(false);
  });
});

describe('prepareLeadQualificationTemplateValues (templates/survey_survey.py:24-95)', () => {
  const values = prepareLeadQualificationTemplateValues(5);

  test('the survey defaults match the template', () => {
    expect(values.surveyType).toBe('survey');
    expect(values.title).toBe('Getting to know you');
    expect(values.teamId).toBe(5);
    expect(values.descriptionDone).toBe('Thanks for answering!');
    expect(values.progressionMode).toBe('number');
    expect(values.questionsLayout).toBe('page_per_question');
  });

  test('the team comes from the default_team_id context and may be unset', () => {
    expect(prepareLeadQualificationTemplateValues(null).teamId).toBeNull();
  });

  test('the first question is a mandatory email char box', () => {
    expect(values.questions[0]).toMatchObject({
      questionType: 'char_box',
      constrMandatory: true,
      validationEmail: true,
      saveAsEmail: true,
    });
  });

  test('the three choice questions each have lead-generating answers', () => {
    const choiceQuestions = values.questions.slice(1);
    expect(choiceQuestions).toHaveLength(3);
    for (const templateQuestion of choiceQuestions) {
      expect(templateQuestion.questionType).toBe('simple_choice');
      expect(
        computeQuestionGenerateLead({
          questionType: templateQuestion.questionType,
          suggestedAnswersGenerateLead: (templateQuestion.suggestedAnswers ?? []).map(
            (answer) => answer.generateLead,
          ),
        }),
      ).toBe(true);
    }
  });

  test('the generating answer counts per question are 1, 2 and 2', () => {
    expect(
      values.questions
        .slice(1)
        .map(
          (templateQuestion) =>
            (templateQuestion.suggestedAnswers ?? []).filter((answer) => answer.generateLead)
              .length,
        ),
    ).toEqual([1, 2, 2]);
  });
});
