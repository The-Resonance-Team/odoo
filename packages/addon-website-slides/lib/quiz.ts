// Pure ports of the quiz scoring of Odoo 20 website_slides.
// Sources: odoo-old/addons/website_slides/models/slide_question.py and
// slide_slide.py. Karma bookkeeping and writes stay out of scope; the point
// selections and statistics are ported.

/** A slide.slide.partner row as the quiz statistics read it. */
export interface QuizPartnerRow {
  readonly slideId: bigint;
  readonly quizAttemptsCount: number;
  readonly completed: boolean;
}

/**
 * `slide.question._compute_answers_validation_error`
 * (slide_question.py:54-60): a question needs at least one correct and one
 * incorrect answer. The empty string is Odoo's valid value.
 */
export function answersValidationError(isCorrectFlags: readonly boolean[]): string {
  const correctCount = isCorrectFlags.filter(Boolean).length;
  if (correctCount === 0 || correctCount === isCorrectFlags.length) {
    return 'This question must have at least one correct answer and one incorrect answer.';
  }
  return '';
}

/** Statistics of one quiz question. */
export interface QuestionStatistics {
  readonly attemptsCount: number;
  readonly attemptsAvg: number;
  readonly doneCount: number;
}

/**
 * `slide.question._compute_statistics` (slide_question.py:37-52): attempts
 * and completions are summed over the slide's partner rows, and the average
 * divides by the number of rows (1 when there are none, like Odoo's
 * `get('attempts_unique', 1)` fallback).
 */
export function questionStatistics(slidePartners: readonly QuizPartnerRow[]): QuestionStatistics {
  const attemptsCount = slidePartners.reduce(
    (total, partner) => total + partner.quizAttemptsCount,
    0,
  );
  const attemptsUnique = slidePartners.length;
  return {
    attemptsCount,
    attemptsAvg: attemptsCount / (attemptsUnique || 1),
    doneCount: slidePartners.filter((partner) => partner.completed).length,
  };
}

/** What would be gained by the next attempt (slide_slide.py:970-1001). */
export function nextQuizKarmaGain(rewards: readonly number[], attemptsCount: number): number {
  return attemptsCount < rewards.length
    ? (rewards[attemptsCount] as number)
    : (rewards[rewards.length - 1] as number);
}

/** What was gained by the attempts already made (slide_slide.py:970-1001). */
export function wonQuizKarma(rewards: readonly number[], attemptsCount: number): number {
  if (attemptsCount <= 0) return 0;
  return attemptsCount < rewards.length
    ? (rewards[attemptsCount - 1] as number)
    : (rewards[rewards.length - 1] as number);
}

/** The points added or removed when a quiz is (un)completed (:925-961). */
export function quizDoneKarma(rewards: readonly number[], attemptsCount: number): number {
  if (attemptsCount <= 0) return 0;
  const index = Math.min(attemptsCount, rewards.length) - 1;
  return rewards[index] as number;
}

/** The per-slide quiz info dictionary of `_compute_quiz_info`. */
export interface QuizInfo {
  readonly quizKarmaMax: number;
  readonly quizKarmaGain: number;
  readonly quizKarmaWon: number;
  readonly quizAttemptsCount: number;
}

/**
 * `_compute_quiz_info` (slide_slide.py:970-1001): a question-less slide has a
 * single zero gain; otherwise the maximum is the first-attempt reward, the
 * next gain follows the attempt count, and the won karma is only filled when
 * the quiz is done (or the membership already completed).
 */
export function quizInfo(
  values: {
    readonly hasQuestions: boolean;
    readonly rewards: readonly number[];
    readonly attemptsCount: number;
    readonly completed: boolean;
  },
  quizDone = false,
): QuizInfo {
  const gains = values.hasQuestions ? values.rewards : [0];
  const result = {
    quizKarmaMax: gains[0] as number,
    quizKarmaGain: gains[0] as number,
    quizKarmaWon: 0,
    quizAttemptsCount: 0,
  };
  if (values.hasQuestions && values.attemptsCount) {
    return {
      ...result,
      quizKarmaGain: nextQuizKarmaGain(gains, values.attemptsCount),
      quizAttemptsCount: values.attemptsCount,
      quizKarmaWon: quizDone || values.completed ? wonQuizKarma(gains, values.attemptsCount) : 0,
    };
  }
  return result;
}

/**
 * `_action_set_quiz_done` plan (slide_slide.py:925-961): nothing to do when
 * there is no membership, attempts, questions, or the membership is already
 * in the target state. The karma is the reward of the attempt count (capped at
 * the last reward), negated when uncompleting.
 */
export function quizDoneKarmaPlan(values: {
  readonly hasQuestions: boolean;
  readonly rewards: readonly number[];
  readonly attemptsCount: number;
  readonly completed: boolean;
  readonly targetCompleted: boolean;
}): { readonly points: number; readonly reason: 'Quiz Completed' | 'Quiz Set Uncompleted' } | null {
  if (
    !values.hasQuestions ||
    values.attemptsCount <= 0 ||
    values.completed === values.targetCompleted
  ) {
    return null;
  }
  const points = quizDoneKarma(values.rewards, values.attemptsCount);
  if (!points) return null;
  return values.targetCompleted
    ? { points, reason: 'Quiz Completed' }
    : { points: -points, reason: 'Quiz Set Uncompleted' };
}

/**
 * `_action_set_quiz_done` guard (slide_slide.py:925-934): the slide must be
 * published and the partner a member. Returns Odoo's error message or null.
 */
export function quizDoneError(values: {
  readonly isMember: boolean;
  readonly isPublished: boolean;
  readonly completed: boolean;
}): string | null {
  if (values.isMember && values.isPublished) return null;
  return values.completed
    ? 'You cannot mark a slide quiz as completed if you are not among its members or it is unpublished.'
    : 'You cannot mark a slide quiz as not completed if you are not among its members or it is unpublished.';
}

/** One karma entry of `slide.channel._get_earned_karma`. */
export interface EarnedKarmaEntry {
  readonly partnerId: bigint;
  readonly karma: number;
  readonly channelId: bigint;
  readonly source: 'quiz' | 'channel';
}

/**
 * `slide.channel._get_earned_karma` (slide_channel.py:800-841): a completed
 * quiz membership earns the reward of its attempts (capped at the fourth
 * reward), and a completed channel membership earns the channel finishing
 * karma. The caller groups the entries per partner; Odoo returns them as a
 * defaultdict of lists.
 */
export function planEarnedKarma(values: {
  readonly completedSlidePartners: readonly {
    readonly partnerId: bigint;
    readonly channelId: bigint;
    readonly quizAttemptsCount: number;
    readonly completed: boolean;
    readonly slideHasQuestions: boolean;
    readonly rewards: readonly number[];
  }[];
  readonly completedChannelMemberships: readonly {
    readonly partnerId: bigint;
    readonly channelId: bigint;
    readonly karmaGenChannelFinish: number;
  }[];
}): EarnedKarmaEntry[] {
  const entries: EarnedKarmaEntry[] = [];
  for (const partner of values.completedSlidePartners) {
    if (!partner.completed || partner.quizAttemptsCount <= 0 || !partner.slideHasQuestions) {
      continue;
    }
    const attempts = Math.min(partner.quizAttemptsCount, partner.rewards.length);
    entries.push({
      partnerId: partner.partnerId,
      karma: partner.rewards[attempts - 1] as number,
      channelId: partner.channelId,
      source: 'quiz',
    });
  }
  for (const membership of values.completedChannelMemberships) {
    entries.push({
      partnerId: membership.partnerId,
      karma: membership.karmaGenChannelFinish,
      channelId: membership.channelId,
      source: 'channel',
    });
  }
  return entries;
}
