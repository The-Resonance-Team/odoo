// Pure ports of the event.track quiz fields, computes and form actions.
// Source: odoo-old/addons/website_event_track_quiz/models/event_track.py
// (pinned 67611077d3ee):
//   quiz fields                  :10-14
//   _compute_quiz_id             :16-19
//   _compute_quiz_questions_count:21-24
//   _compute_quiz_data           :26-71
//   action_add_quiz              :73-85
//   action_view_quiz             :87-99
// The ORM, the search_read, the visitor lookup and the xml-id lookup stay with
// the caller; a track is one value here and the caller loops.

import type { Domain } from '@odoo/addon-mail';

/** `event.track` quiz fields declared by this addon (:10-14). */
export const EVENT_TRACK_QUIZ_FIELDS = [
  'quiz_id',
  'quiz_ids',
  'quiz_questions_count',
  'is_quiz_completed',
  'quiz_points',
] as const;

/** `_compute_quiz_id` (:16-19): the first quiz, or null. */
export function computeQuizId(quizIds: readonly bigint[]): bigint | null {
  return quizIds[0] ?? null;
}

/** `_compute_quiz_questions_count` (:21-24): questions of the track's quiz. */
export function computeQuizQuestionsCount(questionIds: readonly bigint[]): number {
  return questionIds.length;
}

export interface QuizVisitorDomainValues {
  /** `env.user._is_public()`. */
  readonly isPublicUser: boolean;
  /** `ir.http._get_visitor_from_request()` id, null when there is none. */
  readonly currentVisitorId: bigint | null;
  /** `env.user.partner_id` id, null for a public user without a partner. */
  readonly partnerId: bigint | null;
}

/**
 * `_compute_quiz_data` domain decision (:35-50): a public user searches by
 * the current visitor only; a logged-in user with a visitor matches either
 * their partner or that visitor; without a visitor, the partner only. Null
 * means Odoo skips the search entirely (public user without a visitor) and
 * every track with a quiz reads false/0. The `track_id in` leaf and the
 * search_read are the caller's.
 */
export function buildQuizVisitorDomain(values: QuizVisitorDomainValues): Domain | null {
  if (values.isPublicUser) {
    if (values.currentVisitorId == null) {
      return null;
    }
    return [['visitor_id', '=', values.currentVisitorId]];
  }
  if (values.currentVisitorId != null) {
    return [
      '|',
      ['partner_id', '=', values.partnerId],
      ['visitor_id', '=', values.currentVisitorId],
    ];
  }
  return [['partner_id', '=', values.partnerId]];
}

export interface QuizDataTrack {
  readonly id: bigint;
  /** `bool(track.quiz_id)`. */
  readonly hasQuiz: boolean;
}

/** One `event.track.visitor` search_read row (:52-57). */
export interface TrackVisitorQuizRow {
  readonly trackId: bigint;
  readonly quizCompleted: boolean;
  readonly quizPoints: number;
}

export interface QuizTrackValues {
  readonly isQuizCompleted: boolean;
  readonly quizPoints: number;
}

/**
 * `_compute_quiz_data` value mapping (:31-71): tracks without a quiz are
 * false/0; with one, the matching visitor row wins (the last row for a track,
 * as Odoo's dict comprehension does) and a missing row is false/0.
 */
export function computeQuizData(
  tracks: readonly QuizDataTrack[],
  visitorRows: readonly TrackVisitorQuizRow[],
): Map<bigint, QuizTrackValues> {
  const rowsByTrack = new Map<bigint, QuizTrackValues>();
  for (const row of visitorRows) {
    rowsByTrack.set(row.trackId, {
      isQuizCompleted: row.quizCompleted,
      quizPoints: row.quizPoints,
    });
  }
  const values = new Map<bigint, QuizTrackValues>();
  for (const track of tracks) {
    const row = track.hasQuiz ? rowsByTrack.get(track.id) : undefined;
    values.set(track.id, row ?? { isQuizCompleted: false, quizPoints: 0 });
  }
  return values;
}

export interface AddQuizActionValues {
  /** `event_quiz_view_form` id, resolved by the caller. */
  readonly viewId: bigint;
  readonly trackId: bigint;
}

/** `action_add_quiz` (:73-85): open a new quiz locked to the track. */
export function addQuizAction(values: AddQuizActionValues): Record<string, unknown> {
  return {
    type: 'ir.actions.act_window',
    view_mode: 'form',
    res_model: 'event.quiz',
    view_id: values.viewId,
    context: {
      default_event_track_id: values.trackId,
      create: false,
    },
  };
}

export interface ViewQuizActionValues {
  /** `event_quiz_view_form` id, resolved by the caller. */
  readonly viewId: bigint;
  readonly quizId: bigint;
}

/** `action_view_quiz` (:87-99): open the track's quiz form. */
export function viewQuizAction(values: ViewQuizActionValues): Record<string, unknown> {
  return {
    type: 'ir.actions.act_window',
    view_mode: 'form',
    res_model: 'event.quiz',
    res_id: values.quizId,
    view_id: values.viewId,
    context: {
      create: false,
    },
  };
}
