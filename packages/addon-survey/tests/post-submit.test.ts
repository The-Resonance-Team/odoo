import { describe, expect, test } from 'bun:test';

import type { ConditionalMaps } from '../flow';
import {
  computeConditionalValues,
  computeNextPostSubmitPageOrQuestion,
  computePostSubmitQuestions,
  computePrintQuestionIds,
  getInactiveConditionalQuestions,
  getSelectedSuggestedAnswers,
  isLastPostSubmitPageOrQuestion,
  selectInactiveAnswerLineIds,
} from '../flow';

// Odoo 20 source: odoo-old/addons/survey/models/survey_user_input.py (pinned
// 67611077d3ee)
//   _get_conditional_values               :526-561
//   _get_selected_suggested_answers       :563-571
//   _clear_inactive_conditional_answers   :573-594
//   _get_inactive_conditional_questions   :596-604
//   _get_print_questions                  :606-617
//   _get_next_post_submit_page_or_question :619-647
//   _get_post_submit_questions            :649-669
//   _is_last_post_submit_page_or_question :671-697
// Odoo cases: odoo-old/addons/survey/tests/test_survey.py
//   test_can_go_back_answer_created_before_questions :699-716
//   test_get_pages_and_questions_to_show             :732-821 (conditional maps)
// The post-submit flow has no unit test in Odoo; its cases are derived from
// the source and the controller usage (addons/survey/controllers/main.py:334-346).

const maps: ConditionalMaps = {
  triggeringAnswersByQuestion: new Map([
    [1, [10, 11]],
    [2, []],
    [3, [12]],
  ]),
  triggeredQuestionsByAnswer: new Map([
    [10, [1]],
    [11, [1, 3]],
  ]),
};

describe('getSelectedSuggestedAnswers (_get_selected_suggested_answers, :563-571)', () => {
  test('the selected answer ids are deduplicated', () => {
    expect(getSelectedSuggestedAnswers([3, null, 3, 5])).toEqual([3, 5]);
  });
});

describe('computeConditionalValues (_get_conditional_values, :526-561)', () => {
  test('a randomized survey ignores the conditional maps', () => {
    const values = computeConditionalValues({
      questionsSelection: 'random',
      surveyMaps: maps,
      lineSuggestedAnswerIds: [10],
    });
    expect(values.triggeringAnswersByQuestion.size).toBe(0);
    expect(values.triggeredQuestionsByAnswer.size).toBe(0);
    expect(values.selectedAnswers).toEqual([10]);
  });

  test('a normal survey keeps the maps', () => {
    const values = computeConditionalValues({
      questionsSelection: 'all',
      surveyMaps: maps,
      lineSuggestedAnswerIds: [10],
    });
    expect(values.triggeringAnswersByQuestion).toBe(maps.triggeringAnswersByQuestion);
    expect(values.triggeredQuestionsByAnswer).toBe(maps.triggeredQuestionsByAnswer);
  });
});

describe('getInactiveConditionalQuestions (_get_inactive_conditional_questions, :596-604)', () => {
  test('a question is inactive when none of its triggering answers is selected', () => {
    expect(getInactiveConditionalQuestions(maps.triggeringAnswersByQuestion, [10])).toEqual([3]);
    expect(getInactiveConditionalQuestions(maps.triggeringAnswersByQuestion, [11, 12])).toEqual([]);
    // An empty trigger list never deactivates a question.
    expect(getInactiveConditionalQuestions(maps.triggeringAnswersByQuestion, [])).toEqual([1, 3]);
  });
});

describe('selectInactiveAnswerLineIds (_clear_inactive_conditional_answers, :573-594)', () => {
  test('the lines of inactive questions are selected for unlink', () => {
    expect(
      selectInactiveAnswerLineIds(
        [
          { lineId: 1, questionId: 10 },
          { lineId: 2, questionId: 20 },
          { lineId: 3, questionId: 10 },
        ],
        [10],
      ),
    ).toEqual([1, 3]);
  });
});

describe('computePrintQuestionIds (_get_print_questions, :606-617)', () => {
  const base = {
    triggeringAnswersByQuestion: maps.triggeringAnswersByQuestion,
    selectedAnswers: [10],
    surveyQuestionIds: [1, 2, 3, 4],
  };

  test('the survey questions minus the inactive ones', () => {
    expect(
      computePrintQuestionIds({ ...base, isSessionAnswer: false, sessionInactiveQuestionIds: [] }),
    ).toEqual([1, 2, 4]);
  });

  test('a session answer uses the most voted answers inactive questions', () => {
    expect(
      computePrintQuestionIds({ ...base, isSessionAnswer: true, sessionInactiveQuestionIds: [4] }),
    ).toEqual([1, 2, 3]);
  });
});

describe('computePostSubmitQuestions (_get_post_submit_questions, :649-669)', () => {
  test('mandatory skipped questions and triggered unanswered ones, by sequence', () => {
    expect(
      computePostSubmitQuestions({
        lines: [
          { questionId: 1, skipped: true, questionConstrMandatory: true },
          { questionId: 2, skipped: true, questionConstrMandatory: false },
          { questionId: 3, skipped: true, questionConstrMandatory: true },
        ],
        triggeredQuestionsByAnswer: new Map([[5, [3, 4]]]),
        selectedAnswers: [5],
        answeredQuestionIds: [3],
        questionSequences: new Map([
          [1, 10],
          [3, 20],
          [4, 5],
        ]),
      }),
    ).toEqual([4, 1, 3]);
  });

  test('nothing is pending without skipped mandatory or unanswered triggered questions', () => {
    expect(
      computePostSubmitQuestions({
        lines: [],
        triggeredQuestionsByAnswer: new Map(),
        selectedAnswers: [],
        answeredQuestionIds: [],
        questionSequences: new Map(),
      }),
    ).toEqual([]);
  });
});

describe('computeNextPostSubmitPageOrQuestion (_get_next_post_submit_page_or_question, :619-647)', () => {
  const questions = [
    { questionId: 1, pageId: 5, sequence: 10 },
    { questionId: 2, pageId: 6, sequence: 20 },
    { questionId: 3, pageId: 7, sequence: 30 },
  ];

  test('the next question by sequence, or the first after the last', () => {
    const base = {
      questionsLayout: 'page_per_question',
      postSubmitQuestions: questions,
      pageSequences: new Map<number, number>(),
    };
    expect(
      computeNextPostSubmitPageOrQuestion({
        ...base,
        lastDisplayedPageId: 1,
        lastDisplayedSequence: 10,
      }),
    ).toBe(2);
    expect(
      computeNextPostSubmitPageOrQuestion({
        ...base,
        lastDisplayedPageId: 3,
        lastDisplayedSequence: 30,
      }),
    ).toBe(1);
    // No later sequence: fall back on the first.
    expect(
      computeNextPostSubmitPageOrQuestion({
        ...base,
        lastDisplayedPageId: 2,
        lastDisplayedSequence: 100,
      }),
    ).toBe(1);
  });

  test('a section layout walks the pages instead', () => {
    expect(
      computeNextPostSubmitPageOrQuestion({
        questionsLayout: 'page_per_section',
        lastDisplayedPageId: 5,
        lastDisplayedSequence: 10,
        postSubmitQuestions: questions,
        pageSequences: new Map([
          [5, 10],
          [6, 20],
          [7, 30],
        ]),
      }),
    ).toBe(6);
  });

  test('an empty flow has no next page', () => {
    expect(
      computeNextPostSubmitPageOrQuestion({
        questionsLayout: 'page_per_question',
        lastDisplayedPageId: null,
        lastDisplayedSequence: null,
        postSubmitQuestions: [],
        pageSequences: new Map(),
      }),
    ).toBeNull();
  });
});

describe('isLastPostSubmitPageOrQuestion (_is_last_post_submit_page_or_question, :671-697)', () => {
  const questions = [
    { questionId: 1, pageId: 5, sequence: 10 },
    { questionId: 2, pageId: 6, sequence: 20 },
  ];

  test('one page surveys and empty flows are always last', () => {
    expect(
      isLastPostSubmitPageOrQuestion({
        questionsLayout: 'one_page',
        postSubmitQuestions: questions,
        pageOrQuestionId: 1,
      }),
    ).toBe(true);
    expect(
      isLastPostSubmitPageOrQuestion({
        questionsLayout: 'page_per_question',
        postSubmitQuestions: [],
        pageOrQuestionId: 1,
      }),
    ).toBe(true);
  });

  test('the single remaining page or question is last', () => {
    const single = [questions[0] as (typeof questions)[number]];
    expect(
      isLastPostSubmitPageOrQuestion({
        questionsLayout: 'page_per_question',
        postSubmitQuestions: single,
        pageOrQuestionId: 1,
      }),
    ).toBe(true);
    expect(
      isLastPostSubmitPageOrQuestion({
        questionsLayout: 'page_per_question',
        postSubmitQuestions: single,
        pageOrQuestionId: 2,
      }),
    ).toBe(false);
    expect(
      isLastPostSubmitPageOrQuestion({
        questionsLayout: 'page_per_question',
        postSubmitQuestions: questions,
        pageOrQuestionId: 1,
      }),
    ).toBe(false);
  });

  test('a section layout compares pages', () => {
    expect(
      isLastPostSubmitPageOrQuestion({
        questionsLayout: 'page_per_section',
        postSubmitQuestions: questions,
        pageOrQuestionId: 6,
      }),
    ).toBe(false);
  });
});
