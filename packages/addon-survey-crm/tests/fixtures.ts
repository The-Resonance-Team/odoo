// Plain-value fixtures for the survey_crm tests. Tests import only the
// package entry points (../index) and their own fixtures.

import type {
  SurveyQuestionValues,
  SurveyValues,
  UserInputLineValues,
  UserInputValues,
} from '../index';

export function question(overrides: Partial<SurveyQuestionValues> = {}): SurveyQuestionValues {
  return {
    id: 1,
    title: 'Question',
    questionType: 'simple_choice',
    saveAsNickname: false,
    validationEmail: false,
    ...overrides,
  };
}

export function line(overrides: Partial<UserInputLineValues> = {}): UserInputLineValues {
  return {
    question: question(),
    skipped: false,
    matrixRowDisplayName: null,
    suggestedAnswerId: null,
    suggestedAnswerDisplayName: null,
    suggestedAnswerValueImageFilename: null,
    suggestedAnswerGenerateLead: false,
    answerType: null,
    valueCharBox: null,
    valueTextBox: null,
    valueNumericalBox: null,
    valueScale: null,
    valueDate: null,
    valueDatetime: null,
    suggestedAnswerValue: null,
    ...overrides,
  };
}

export function suggestionLine(
  value: string,
  overrides: Partial<UserInputLineValues> = {},
): UserInputLineValues {
  return line({
    answerType: 'suggestion',
    suggestedAnswerId: 10,
    suggestedAnswerDisplayName: value,
    suggestedAnswerValue: value,
    ...overrides,
  });
}

export function survey(overrides: Partial<SurveyValues> = {}): SurveyValues {
  return { id: 1, model: 'survey.survey', surveyType: 'survey', ...overrides };
}

export function input(overrides: Partial<UserInputValues> = {}): UserInputValues {
  return {
    id: 1,
    survey: survey(),
    lines: [],
    partnerName: null,
    partnerEmail: null,
    partnerId: null,
    partnerActive: false,
    isSessionAnswer: false,
    createDate: '2026-01-01 10:00:00',
    ...overrides,
  };
}
