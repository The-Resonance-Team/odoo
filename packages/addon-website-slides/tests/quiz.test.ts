import { describe, expect, test } from 'bun:test';

import {
  answersValidationError,
  nextQuizKarmaGain,
  planEarnedKarma,
  questionStatistics,
  quizDoneError,
  quizDoneKarma,
  quizDoneKarmaPlan,
  quizInfo,
  wonQuizKarma,
} from '../index';

// Odoo 20 source: website_slides/models/slide_question.py:37-60 and
// slide_slide.py:918-1001. Odoo cases: tests/test_slide_question.py,
// tests/test_gamification_karma.py.

const REWARDS = [10, 7, 5, 2] as const;

describe('answersValidationError (slide_question.py:54-60)', () => {
  test('at least one correct and one incorrect answer are required', () => {
    const message = 'This question must have at least one correct answer and one incorrect answer.';
    expect(answersValidationError([])).toBe(message);
    expect(answersValidationError([false])).toBe(message);
    expect(answersValidationError([true])).toBe(message);
    expect(answersValidationError([true, true])).toBe(message);
    expect(answersValidationError([true, false])).toBe('');
    expect(answersValidationError([false, false, true])).toBe('');
  });
});

describe('questionStatistics (slide_question.py:37-52)', () => {
  test('attempts and completions are summed, the average divides by rows', () => {
    expect(
      questionStatistics([
        { slideId: 1n, quizAttemptsCount: 2, completed: true },
        { slideId: 1n, quizAttemptsCount: 1, completed: false },
      ]),
    ).toEqual({ attemptsCount: 3, attemptsAvg: 1.5, doneCount: 1 });
  });

  test('no partner rows give zeroes', () => {
    expect(questionStatistics([])).toEqual({ attemptsCount: 0, attemptsAvg: 0, doneCount: 0 });
  });
});

describe('quiz karma selections (slide_slide.py:925-1001)', () => {
  test('the next gain follows the attempt count, capped at the last reward', () => {
    expect(nextQuizKarmaGain(REWARDS, 1)).toBe(7);
    expect(nextQuizKarmaGain(REWARDS, 3)).toBe(2);
    expect(nextQuizKarmaGain(REWARDS, 4)).toBe(2);
  });

  test('the won gain is the reward of the attempt just made', () => {
    expect(wonQuizKarma(REWARDS, 0)).toBe(0);
    expect(wonQuizKarma(REWARDS, 1)).toBe(10);
    expect(wonQuizKarma(REWARDS, 2)).toBe(7);
    expect(wonQuizKarma(REWARDS, 5)).toBe(2);
  });

  test('the done karma indexes the attempt count from one', () => {
    expect(quizDoneKarma(REWARDS, 0)).toBe(0);
    expect(quizDoneKarma(REWARDS, 1)).toBe(10);
    expect(quizDoneKarma(REWARDS, 4)).toBe(2);
    expect(quizDoneKarma(REWARDS, 5)).toBe(2);
  });
});

describe('quizInfo (_compute_quiz_info, :970-1001)', () => {
  const base = { hasQuestions: true, rewards: REWARDS, attemptsCount: 1, completed: false };

  test('a first attempt shows the max and the next gain', () => {
    expect(quizInfo(base)).toEqual({
      quizKarmaMax: 10,
      quizKarmaGain: 7,
      quizKarmaWon: 0,
      quizAttemptsCount: 1,
    });
  });

  test('the won karma is filled when done', () => {
    expect(quizInfo(base, true).quizKarmaWon).toBe(10);
    expect(quizInfo({ ...base, completed: true }).quizKarmaWon).toBe(10);
    expect(quizInfo({ ...base, attemptsCount: 4 }).quizKarmaGain).toBe(2);
    expect(quizInfo({ ...base, attemptsCount: 4 }).quizKarmaWon).toBe(0);
  });

  test('no question is a single zero gain', () => {
    expect(quizInfo({ ...base, hasQuestions: false, attemptsCount: 3 })).toEqual({
      quizKarmaMax: 0,
      quizKarmaGain: 0,
      quizKarmaWon: 0,
      quizAttemptsCount: 0,
    });
  });

  test('no attempt yet keeps the first gain and no attempt count', () => {
    expect(quizInfo({ ...base, attemptsCount: 0 })).toEqual({
      quizKarmaMax: 10,
      quizKarmaGain: 10,
      quizKarmaWon: 0,
      quizAttemptsCount: 0,
    });
  });
});

describe('quizDoneKarmaPlan (_action_set_quiz_done, :925-961)', () => {
  const base = {
    hasQuestions: true,
    rewards: REWARDS,
    attemptsCount: 1,
    completed: false,
    targetCompleted: true,
  };

  test('completing adds the reward of the attempt', () => {
    expect(quizDoneKarmaPlan(base)).toEqual({ points: 10, reason: 'Quiz Completed' });
    expect(quizDoneKarmaPlan({ ...base, attemptsCount: 2 })).toEqual({
      points: 7,
      reason: 'Quiz Completed',
    });
  });

  test('uncompleting removes it', () => {
    expect(
      quizDoneKarmaPlan({ ...base, completed: true, targetCompleted: false, attemptsCount: 2 }),
    ).toEqual({ points: -7, reason: 'Quiz Set Uncompleted' });
  });

  test('nothing happens without a state change, attempts or question', () => {
    expect(quizDoneKarmaPlan({ ...base, completed: true })).toBeNull();
    expect(quizDoneKarmaPlan({ ...base, attemptsCount: 0 })).toBeNull();
    expect(quizDoneKarmaPlan({ ...base, hasQuestions: false })).toBeNull();
    expect(quizDoneKarmaPlan({ ...base, rewards: [0, 0, 0, 0] })).toBeNull();
  });
});

describe('quizDoneError (:925-934)', () => {
  test('a member of a published slide has no error', () => {
    expect(quizDoneError({ isMember: true, isPublished: true, completed: true })).toBeNull();
  });

  test('the message depends on the target state', () => {
    expect(quizDoneError({ isMember: false, isPublished: true, completed: true })).toBe(
      'You cannot mark a slide quiz as completed if you are not among its members or it is unpublished.',
    );
    expect(quizDoneError({ isMember: true, isPublished: false, completed: false })).toBe(
      'You cannot mark a slide quiz as not completed if you are not among its members or it is unpublished.',
    );
  });
});

describe('planEarnedKarma (_get_earned_karma, slide_channel.py:800-841)', () => {
  test('completed quizzes earn the reward of their attempts, channels their finish karma', () => {
    expect(
      planEarnedKarma({
        completedSlidePartners: [
          {
            partnerId: 1n,
            channelId: 7n,
            quizAttemptsCount: 2,
            completed: true,
            slideHasQuestions: true,
            rewards: REWARDS,
          },
          {
            partnerId: 1n,
            channelId: 7n,
            quizAttemptsCount: 5,
            completed: true,
            slideHasQuestions: true,
            rewards: REWARDS,
          },
          {
            partnerId: 1n,
            channelId: 7n,
            quizAttemptsCount: 2,
            completed: false,
            slideHasQuestions: true,
            rewards: REWARDS,
          },
          {
            partnerId: 1n,
            channelId: 7n,
            quizAttemptsCount: 2,
            completed: true,
            slideHasQuestions: false,
            rewards: REWARDS,
          },
        ],
        completedChannelMemberships: [{ partnerId: 1n, channelId: 7n, karmaGenChannelFinish: 100 }],
      }),
    ).toEqual([
      { partnerId: 1n, karma: 7, channelId: 7n, source: 'quiz' },
      { partnerId: 1n, karma: 2, channelId: 7n, source: 'quiz' },
      { partnerId: 1n, karma: 100, channelId: 7n, source: 'channel' },
    ]);
  });
});
