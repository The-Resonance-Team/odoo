import { describe, expect, test } from 'bun:test';

import {
  getConditionalMaps,
  getNextPageOrQuestion,
  isFirstPageOrQuestion,
  isLastPageOrQuestion,
  type QuestionNode,
} from '../index';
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

describe('getNextPageOrQuestion (_get_next_page_or_question, :752-815)', () => {
  const active = new Set<number>();

  test('the first page is returned from 0, and either end returns null', () => {
    const pages = [node({ id: 1 }), node({ id: 2 })];
    expect(
      getNextPageOrQuestion({
        layout: 'page_per_question',
        pagesOrQuestions: pages,
        currentId: 0,
        goBack: false,
        inactiveQuestionIds: active,
      }),
    ).toBe(1);
    expect(
      getNextPageOrQuestion({
        layout: 'page_per_question',
        pagesOrQuestions: pages,
        currentId: 2,
        goBack: false,
        inactiveQuestionIds: active,
      }),
    ).toBeNull();
    expect(
      getNextPageOrQuestion({
        layout: 'page_per_question',
        pagesOrQuestions: pages,
        currentId: 1,
        goBack: true,
        inactiveQuestionIds: active,
      }),
    ).toBeNull();
  });

  test('inactive questions are skipped', () => {
    // test_survey_flow_with_conditions.py:11-140: q04 is inactive and skipped.
    const pages = [node({ id: 1 }), node({ id: 2 }), node({ id: 3 })];
    expect(
      getNextPageOrQuestion({
        layout: 'page_per_question',
        pagesOrQuestions: pages,
        currentId: 1,
        goBack: false,
        inactiveQuestionIds: new Set([2]),
      }),
    ).toBe(3);
    expect(
      getNextPageOrQuestion({
        layout: 'page_per_question',
        pagesOrQuestions: pages,
        currentId: 3,
        goBack: true,
        inactiveQuestionIds: new Set([2]),
      }),
    ).toBe(1);
  });

  test('a page with a description is shown even when empty', () => {
    const pages = [
      node({ id: 1 }),
      node({ id: 2, isPage: true, questionType: null, hasDescription: true, questionIds: [] }),
      node({ id: 3 }),
    ];
    expect(
      getNextPageOrQuestion({
        layout: 'page_per_question',
        pagesOrQuestions: pages,
        currentId: 1,
        goBack: false,
        inactiveQuestionIds: active,
      }),
    ).toBe(2);
  });

  test('a page is skipped when all its questions are inactive', () => {
    const pages = [
      node({ id: 1 }),
      node({ id: 2, isPage: true, questionType: null, hasDescription: false, questionIds: [4] }),
      node({ id: 3 }),
    ];
    expect(
      getNextPageOrQuestion({
        layout: 'page_per_question',
        pagesOrQuestions: pages,
        currentId: 1,
        goBack: false,
        inactiveQuestionIds: new Set([4]),
      }),
    ).toBe(3);
  });

  test('sections are skipped when all their questions are inactive', () => {
    const sections = [
      node({ id: 1, isPage: true, questionType: null, questionIds: [10] }),
      node({ id: 2, isPage: true, questionType: null, questionIds: [11] }),
    ];
    expect(
      getNextPageOrQuestion({
        layout: 'page_per_section',
        pagesOrQuestions: sections,
        currentId: 1,
        goBack: false,
        inactiveQuestionIds: new Set([11]),
      }),
    ).toBeNull();
    expect(
      getNextPageOrQuestion({
        layout: 'page_per_section',
        pagesOrQuestions: sections,
        currentId: 1,
        goBack: false,
        inactiveQuestionIds: active,
      }),
    ).toBe(2);
  });
});

describe('isFirstPageOrQuestion (_is_first_page_or_question, :817-826)', () => {
  test('the first screen depends on the first section description', () => {
    expect(
      isFirstPageOrQuestion({
        pageIds: [1, 5],
        questionIds: [2, 3],
        firstPageHasDescription: true,
        pageOrQuestionId: 1,
      }),
    ).toBe(true);
    expect(
      isFirstPageOrQuestion({
        pageIds: [1, 5],
        questionIds: [2, 3],
        firstPageHasDescription: false,
        pageOrQuestionId: 2,
      }),
    ).toBe(true);
    expect(
      isFirstPageOrQuestion({
        pageIds: [1, 5],
        questionIds: [2, 3],
        firstPageHasDescription: false,
        pageOrQuestionId: 3,
      }),
    ).toBe(false);
  });
});

describe('isLastPageOrQuestion (_is_last_page_or_question, :828-853)', () => {
  test('a one-page survey is always last', () => {
    expect(
      isLastPageOrQuestion({
        layout: 'one_page',
        pagesOrQuestions: [],
        currentId: 1,
        inactiveQuestionIds: new Set(),
      }),
    ).toBe(true);
  });

  test('the last item and inactive tails', () => {
    const pages = [node({ id: 1 }), node({ id: 2 }), node({ id: 3 })];
    expect(
      isLastPageOrQuestion({
        layout: 'page_per_question',
        pagesOrQuestions: pages,
        currentId: 3,
        inactiveQuestionIds: new Set(),
      }),
    ).toBe(true);
    expect(
      isLastPageOrQuestion({
        layout: 'page_per_question',
        pagesOrQuestions: pages,
        currentId: 1,
        inactiveQuestionIds: new Set([2, 3]),
      }),
    ).toBe(true);
    expect(
      isLastPageOrQuestion({
        layout: 'page_per_question',
        pagesOrQuestions: pages,
        currentId: 1,
        inactiveQuestionIds: new Set([2]),
      }),
    ).toBe(false);
  });

  test('sections are last when no following section has an active question', () => {
    const sections = [
      node({ id: 1, isPage: true, questionIds: [10] }),
      node({ id: 2, isPage: true, questionIds: [11] }),
    ];
    expect(
      isLastPageOrQuestion({
        layout: 'page_per_section',
        pagesOrQuestions: sections,
        currentId: 1,
        inactiveQuestionIds: new Set([11]),
      }),
    ).toBe(true);
    expect(
      isLastPageOrQuestion({
        layout: 'page_per_section',
        pagesOrQuestions: sections,
        currentId: 1,
        inactiveQuestionIds: new Set(),
      }),
    ).toBe(false);
  });
});

describe('getConditionalMaps (_get_conditional_maps, :898-911)', () => {
  test('questions map to their answers and answers to their questions', () => {
    // test_survey_flow_with_conditions.py:11-140 builds q02 triggered by q01
    // and q07 triggered by q03.
    const maps = getConditionalMaps([
      { id: 1, triggeringAnswerIds: [] },
      { id: 2, triggeringAnswerIds: [10, 11] },
      { id: 3, triggeringAnswerIds: [11] },
    ]);
    expect(maps.triggeringAnswersByQuestion.get(2)).toEqual([10, 11]);
    expect(maps.triggeredQuestionsByAnswer.get(10)).toEqual([2]);
    expect(maps.triggeredQuestionsByAnswer.get(11)).toEqual([2, 3]);
  });
});
