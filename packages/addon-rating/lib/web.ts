// Port of the pure JavaScript behavior of addons/rating/static/src (pinned
// 67611077d3ee): the feedback markup conversion (rating_model.js), the
// message emptiness and remove-params patches (message_model_patch.js) and
// the thread rating defaults (thread_model_patch.js). Model registration,
// fields and services stay with the caller.

/**
 * `htmlEscape` from @odoo/owl, as used by `convertLineBreakToBr`: escape
 * &, <, >, ', " and ` in that order.
 */
function htmlEscape(value: string): string {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll("'", '&#x27;')
    .replaceAll('"', '&quot;')
    .replaceAll('`', '&#x60;');
}

/**
 * `convertLineBreakToBr` (mail/static/src/utils/common/format.js:404-406):
 * escape the content, then replace every \r or \n with a \<br/>. Odoo returns
 * a markup; the port returns the string and leaves markup safety to the caller.
 */
export function convertLineBreakToBr(value: string): string {
  return htmlEscape(value).replace(/(\r|\n)/g, '<br/>');
}

/** `Rating.markupFeedback` (rating_model.js:18-21). */
export function markupFeedback(feedback: string): string {
  return convertLineBreakToBr(feedback);
}

/**
 * `Message.computeIsEmpty` patch (message_model_patch.js:12-14): a message is
 * empty only when it is empty and has no rating id or value.
 */
export function computeMessageIsEmpty(
  superIsEmpty: boolean,
  ratingId: unknown,
  ratingValue: unknown,
): boolean {
  return superIsEmpty && !ratingId && !ratingValue;
}

/** `Message.removeParams` patch (message_model_patch.js:16-18). */
export function messageRemoveParams<T extends Record<string, unknown>>(
  base: T,
): Omit<T, 'rating_value'> & { rating_value: false } {
  return { ...base, rating_value: false };
}

/** `Thread.setup` patch fields (thread_model_patch.js:7-15). */
export const THREAD_RATING_DEFAULTS = {
  rating_avg: undefined,
  rating_count: undefined,
  rating_stats: undefined,
} as const;
