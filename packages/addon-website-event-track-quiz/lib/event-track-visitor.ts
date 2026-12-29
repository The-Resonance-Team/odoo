// Pure field list and defaults of the event.track.visitor quiz extension.
// Source: odoo-old/addons/website_event_track_quiz/models/event_track_visitor.py
// (pinned 67611077d3ee):
//   quiz_completed, quiz_points :10-11
// The model and the ORM stay with the caller.

/** Fields added to `event.track.visitor` (:10-11). */
export const EVENT_TRACK_VISITOR_FIELDS = ['quiz_completed', 'quiz_points'] as const;

/** `quiz_completed` is False by default and `quiz_points` defaults to 0 (:10-11). */
export const EVENT_TRACK_VISITOR_DEFAULTS = { quizCompleted: false, quizPoints: 0 } as const;
