import { describe, expect, test } from 'bun:test';

import {
  canGoBack,
  getPagesAndQuestionsToShow,
  getPagesOrQuestions,
  prepareUserInputPredefinedQuestions,
  type QuestionNode,
} from '../index';

// Odoo 20 source: odoo-old/addons/survey/models/survey_survey.py (pinned
// 67611077d3ee)
//   _prepare_user_input_predefined_questions :628-652
//   _can_go_back                            :654-672
//   _get_pages_or_questions                 :707-721
//   _get_pages_and_questions_to_show        :723-750
//   _get_next_page_or_question             :752-815
//   _is_first_page_or_question             :817-826
//   _is_last_page_or_question              :828-853
//   _get_conditional_maps                  :898-911
// Odoo tests: odoo-old/addons/survey/tests/test_survey.py,
// test_survey_randomize.py, test_survey_flow_with_conditions.py.

function node(overrides: Partial<QuestionNode> & Pick<QuestionNode, 'id'>): QuestionNode {
  return {
    sequence: overrides.id,
    isPage: false,
    questionType: 'text_box',
    hasDescription: false,
    pageId: null,
    triggeringAnswerIds: [],
    triggeringQuestionIds: [],
    questionIds: [],
    ...overrides,
  };
}

describe('prepareUserInputPredefinedQuestions (_prepare_user_input_predefined_questions, :628-652)', () => {
  // test_survey_randomize.py:9-59 (test_01_generate_randomized_questions):
  // page 1 has 5 questions and random_questions_count 3, page 2 has 10 and 5,
  // page 3 has 2 and 4 (more than it holds).
  const questionIds = Array.from({ length: 17 }, (_, index) => index + 1);
  const questionPageIds = new Map<number, number | null>([
    ...[1, 2, 3, 4, 5].map((id) => [id, 1] as const),
    ...[6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map((id) => [id, 2] as const),
    ...[16, 17].map((id) => [id, 3] as const),
  ]);
  const pageQuestionIds = new Map<number, readonly number[]>([
    [1, [1, 2, 3, 4, 5]],
    [2, [6, 7, 8, 9, 10, 11, 12, 13, 14, 15]],
    [3, [16, 17]],
  ]);
  const randomQuestionsCount = new Map<number, number>([
    [1, 3],
    [2, 5],
    [3, 4],
  ]);
  const sampleFirst = (items: readonly number[], count: number): number[] => items.slice(0, count);

  test('random selection samples each page down to its count', () => {
    const generated = prepareUserInputPredefinedQuestions({
      questionsSelection: 'random',
      questionIds,
      questionPageIds,
      pageIds: [1, 2, 3],
      pageQuestionIds,
      randomQuestionsCount,
      sample: sampleFirst,
    });
    expect(generated.length).toBe(10);
    expect(generated.filter((id) => id >= 1 && id <= 5).length).toBe(3);
    expect(generated.filter((id) => id >= 6 && id <= 15).length).toBe(5);
    expect(generated.filter((id) => id >= 16 && id <= 17).length).toBe(2);
    expect(new Set(generated).size).toBe(10);
  });

  test('all selection keeps every question', () => {
    expect(
      prepareUserInputPredefinedQuestions({
        questionsSelection: 'all',
        questionIds,
        questionPageIds,
        pageIds: [1, 2, 3],
        pageQuestionIds,
        randomQuestionsCount,
        sample: sampleFirst,
      }),
    ).toEqual(questionIds);
  });

  test('questions outside pages come first', () => {
    expect(
      prepareUserInputPredefinedQuestions({
        questionsSelection: 'all',
        questionIds: [100, 1],
        questionPageIds: new Map([
          [100, null],
          [1, 1],
        ]),
        pageIds: [1],
        pageQuestionIds: new Map([[1, [1]]]),
        randomQuestionsCount: new Map(),
        sample: sampleFirst,
      }),
    ).toEqual([100, 1]);
  });
});

describe('canGoBack (_can_go_back, :654-672)', () => {
  const base = {
    layout: 'page_per_question' as const,
    usersCanGoBack: true,
    answerState: 'in_progress' as const,
    isSessionAnswer: false,
    pageIds: [] as number[],
    pageOrQuestionId: 2,
    firstPredefinedQuestionId: null as number | null,
  };

  test('the Odoo case: an answer created before the questions can go back', () => {
    // test_survey.py:699-716 (test_can_go_back_answer_created_before_questions).
    expect(canGoBack(base)).toBe(true);
  });

  test('the guards of the method', () => {
    expect(canGoBack({ ...base, layout: 'one_page' })).toBe(false);
    expect(canGoBack({ ...base, usersCanGoBack: false })).toBe(false);
    expect(canGoBack({ ...base, answerState: 'done' })).toBe(false);
    expect(canGoBack({ ...base, isSessionAnswer: true })).toBe(false);
    expect(canGoBack({ ...base, pageIds: [1, 2], pageOrQuestionId: 1 })).toBe(false);
    expect(canGoBack({ ...base, firstPredefinedQuestionId: 2 })).toBe(false);
    expect(canGoBack({ ...base, layout: 'page_per_section', firstPredefinedQuestionId: 2 })).toBe(
      true,
    );
  });
});

describe('getPagesOrQuestions (_get_pages_or_questions, :707-721)', () => {
  const base = {
    questionsSelection: 'all' as const,
    sessionState: null,
    predefinedQuestionIds: [1],
    pageIds: [10],
    pagesAndQuestionsToShow: [1, 2],
  };

  test('each layout picks its list', () => {
    expect(getPagesOrQuestions({ ...base, layout: 'page_per_section' })).toEqual([10]);
    expect(getPagesOrQuestions({ ...base, layout: 'page_per_question' })).toEqual([1, 2]);
    expect(getPagesOrQuestions({ ...base, layout: 'one_page' })).toEqual([]);
  });

  test('a random survey without a session shows the predefined questions', () => {
    // test_survey_randomize.py:49-56: the generated questions are the ones
    // prepared for the user input.
    expect(
      getPagesOrQuestions({
        ...base,
        layout: 'page_per_question',
        questionsSelection: 'random',
      }),
    ).toEqual([1]);
    expect(
      getPagesOrQuestions({
        ...base,
        layout: 'page_per_question',
        questionsSelection: 'random',
        sessionState: 'in_progress',
      }),
    ).toEqual([1, 2]);
  });
});

describe('getPagesAndQuestionsToShow (_get_pages_and_questions_to_show, :723-750)', () => {
  // test_survey.py:732-819 (test_get_pages_and_questions_to_show): page
  // without description (1) invalid, simple_choice 2 and 3 triggered by the
  // later question 5 invalid, page 4 with description valid, 5 not
  // conditional, 6 triggered by 5 and 7 valid, 7 valid.
  const nodes: QuestionNode[] = [
    node({ id: 1, sequence: 1, isPage: true, questionType: null, hasDescription: false }),
    node({
      id: 2,
      sequence: 2,
      questionType: 'simple_choice',
      triggeringAnswerIds: [50],
      triggeringQuestionIds: [5],
    }),
    node({
      id: 3,
      sequence: 3,
      questionType: 'simple_choice',
      triggeringAnswerIds: [50],
      triggeringQuestionIds: [5],
    }),
    node({ id: 4, sequence: 4, isPage: true, questionType: null, hasDescription: true }),
    node({ id: 5, sequence: 5, questionType: 'multiple_choice' }),
    node({ id: 6, sequence: 6, triggeringAnswerIds: [50, 70], triggeringQuestionIds: [5, 7] }),
    node({ id: 7, sequence: 7, questionType: 'multiple_choice' }),
  ];

  test('invalid conditional questions and empty pages are removed', () => {
    expect(getPagesAndQuestionsToShow(nodes)).toEqual([4, 5, 6, 7]);
  });

  test('an invalid trigger chain propagates', () => {
    const chained = [
      node({
        id: 1,
        sequence: 1,
        questionType: 'simple_choice',
        triggeringAnswerIds: [10],
        triggeringQuestionIds: [3],
      }),
      node({
        id: 2,
        sequence: 2,
        questionType: 'simple_choice',
        triggeringAnswerIds: [20],
        triggeringQuestionIds: [1],
      }),
      node({ id: 3, sequence: 3, questionType: 'simple_choice' }),
    ];
    // Question 1 is triggered by the later question 3: invalid. Question 2 is
    // then triggered by the invalid question 1: invalid too.
    expect(getPagesAndQuestionsToShow(chained)).toEqual([3]);
  });

  test('a valid earlier trigger keeps the question', () => {
    const valid = [
      node({ id: 1, sequence: 1, questionType: 'simple_choice' }),
      node({ id: 2, sequence: 2, triggeringAnswerIds: [10], triggeringQuestionIds: [1] }),
    ];
    expect(getPagesAndQuestionsToShow(valid)).toEqual([1, 2]);
  });
});
