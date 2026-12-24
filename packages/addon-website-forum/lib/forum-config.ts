// forum.forum field selections, defaults and karma thresholds.
// Source: odoo-old/addons/website_forum/models/forum_forum.py (pinned
// 67611077d3ee):62-142. The ORM field declarations stay in the caller.

export const MOST_USED_TAGS_COUNT = 5;

import type { SelectionEntry } from './types';

export type ForumPrivacy = 'public' | 'connected' | 'private';
export type ForumMode = 'questions' | 'discussions';

export const FORUM_MODE_SELECTION: readonly SelectionEntry[] = [
  { value: 'questions', label: 'Questions (1 answer)' },
  { value: 'discussions', label: 'Discussions (multiple answers)' },
];

export const FORUM_PRIVACY_SELECTION: readonly SelectionEntry[] = [
  { value: 'public', label: 'Public' },
  { value: 'connected', label: 'Signed In' },
  { value: 'private', label: 'Some users' },
];

export const FORUM_DEFAULT_ORDER_SELECTION: readonly SelectionEntry[] = [
  { value: 'create_date desc', label: 'Newest' },
  { value: 'last_activity_date desc', label: 'Last Updated' },
  { value: 'vote_count desc', label: 'Most Voted' },
  { value: 'relevancy desc', label: 'Relevance' },
  { value: 'child_count desc', label: 'Answered' },
];

/** Non-karma field defaults (forum_forum.py:69-116). */
export const FORUM_DEFAULTS = {
  sequence: 1,
  mode: 'questions' as ForumMode,
  privacy: 'public' as ForumPrivacy,
  active: true,
  defaultOrder: 'last_activity_date desc',
  relevancyPostVote: 0.8,
  relevancyTimeDecay: 1.8,
  allowShare: true,
} as const;

/** Karma field defaults, in declaration order (forum_forum.py:116-142). */
export const FORUM_KARMA_DEFAULTS = {
  karmaGenQuestionNew: 2,
  karmaGenQuestionUpvote: 5,
  karmaGenQuestionDownvote: -2,
  karmaGenAnswerUpvote: 10,
  karmaGenAnswerDownvote: -2,
  karmaGenAnswerAccept: 2,
  karmaGenAnswerAccepted: 15,
  karmaGenAnswerFlagged: -100,
  karmaAsk: 3,
  karmaAnswer: 3,
  karmaEditOwn: 1,
  karmaEditAll: 300,
  karmaEditRetag: 75,
  karmaCloseOwn: 100,
  karmaCloseAll: 500,
  karmaUnlinkOwn: 500,
  karmaUnlinkAll: 1000,
  karmaTagCreate: 30,
  karmaUpvote: 5,
  karmaDownvote: 50,
  karmaAnswerAcceptOwn: 20,
  karmaAnswerAcceptAll: 500,
  karmaCommentOwn: 1,
  karmaCommentAll: 1,
  karmaCommentConvertOwn: 50,
  karmaCommentConvertAll: 500,
  karmaCommentUnlinkOwn: 50,
  karmaCommentUnlinkAll: 500,
  karmaFlag: 500,
  karmaDofollow: 500,
  karmaEditor: 30,
  karmaUserBio: 750,
  karmaPost: 100,
  karmaModerate: 1000,
} as const;
export interface WelcomeMessageStrings {
  readonly welcome: string;
  readonly share: string;
  readonly dismiss: string;
  readonly signUp: string;
}

/** `_get_default_welcome_message` (:30-57); translations are the caller's strings. */
export function defaultWelcomeMessage(strings: WelcomeMessageStrings): string {
  return `
                <h2 class="display-3-fs" style="text-align: center;clear-both;font-weight: bold;">${strings.welcome}</h2>
                <div class="text-white">
                    <p class="lead" style="text-align: center;">${strings.share}</p>
                    <p style="text-align: center;">
                        <a class="btn btn-primary forum_register_url o_translate_inline" href="/web/login">${strings.signUp}</a>
                        <button type="button" class="btn btn-light js_close_intro" aria-label="Dismiss message">
                            ${strings.dismiss}
                        </button>
                    </p>
                </div>
            `;
}
