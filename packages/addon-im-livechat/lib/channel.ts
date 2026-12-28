// Pure ports of im_livechat channel / discuss-channel decisions.
// Sources: odoo-old/addons/im_livechat/models/im_livechat_channel.py and
// discuss_channel.py (pinned 67611077d3ee). ORM searches, HTTP controllers,
// bus notifications, QWeb rendering and DML stay in the caller.

import type { ChatbotStepType } from './chatbot';

/** Time in seconds between two sessions assigned to the same operator. */
export const OPERATOR_BUFFER_TIME_SECONDS = 120;

export const LIVECHAT_CHANNEL_MAX_SESSIONS_MODES = ['unlimited', 'limited'] as const;
export type LivechatMaxSessionsMode = (typeof LIVECHAT_CHANNEL_MAX_SESSIONS_MODES)[number];

export const LIVECHAT_RULE_ACTIONS = [
  'display_button',
  'display_button_and_text',
  'auto_popup',
  'hide_button',
] as const;
export type LivechatRuleAction = (typeof LIVECHAT_RULE_ACTIONS)[number];

export const CHATBOT_ENABLED_CONDITIONS = [
  'always',
  'only_if_no_operator',
  'only_if_operator',
] as const;
export type ChatbotEnabledCondition = (typeof CHATBOT_ENABLED_CONDITIONS)[number];

export const LIVECHAT_STATUS = ['in_progress', 'need_help'] as const;
export type LivechatStatus = (typeof LIVECHAT_STATUS)[number] | false;

export const LIVECHAT_OUTCOMES = ['no_answer', 'no_agent', 'no_failure', 'escalated'] as const;
export type LivechatOutcome = (typeof LIVECHAT_OUTCOMES)[number];

export const LIVECHAT_FAILURES = ['no_answer', 'no_agent', 'no_failure'] as const;
export type LivechatFailure = (typeof LIVECHAT_FAILURES)[number];

export const LIVECHAT_RATINGS = ['1', '3', '5'] as const;
export type LivechatRating = (typeof LIVECHAT_RATINGS)[number];

/** im_livechat.channel: default texts. */
export const DEFAULT_BUTTON_TEXT = 'Need help? Chat with us.';
export const DEFAULT_WELCOME_MESSAGE = 'How may I help you?';

/**
 * _are_you_inside: the current user is inside the channel when they are one of
 * the channel operators.
 */
export function areYouInside(currentUserId: number, operatorUserIds: readonly number[]): boolean {
  return operatorUserIds.includes(currentUserId);
}

/**
 * Pure rating-to-percentage conversion used by discuss.channel and
 * im_livechat.channel.member.history. Odoo returns False for a falsy rating;
 * the port returns null.
 */
export function ratingSelectionToPercentage(rating: string | number | null | false | undefined): number | null {
  if (!rating) {
    return null;
  }
  const numeric = typeof rating === 'number' ? rating : Number(rating);
  return ((numeric - 1.0) * 100.0) / 4.0;
}

/**
 * _compute_livechat_outcome: escalated sessions report "escalated", otherwise
 * the channel failure value is carried over.
 */
export function computeLivechatOutcome(input: {
  readonly isEscalated: boolean;
  readonly failure: LivechatFailure | null | false;
}): LivechatOutcome | null {
  if (input.isEscalated) {
    return 'escalated';
  }
  return input.failure || null;
}

/**
 * _compute_livechat_is_escalated: more than one agent history means escalated.
 */
export function computeIsSessionEscalated(agentHistoryCount: number): boolean {
  return agentHistoryCount > 1;
}

/**
 * _compute_duration / session duration hour: duration in hours between start
 * and end. Negative durations are clamped to 0 by member-history logic; channel
 * duration does not clamp. The `clampNegative` flag selects the behavior.
 */
export function computeDurationHours(
  startMs: number,
  endMs: number,
  clampNegative = false,
): number {
  const hours = (endMs - startMs) / 3_600_000;
  if (clampNegative) {
    return Math.max(hours, 0);
  }
  return hours;
}

/**
 * _compute_livechat_start_hour: hour-of-day (0-23) from a datetime. The caller
 * supplies the datetime already interpreted in the desired timezone.
 */
export function computeStartHour(date: Date): number {
  return date.getUTCHours();
}

/**
 * _compute_livechat_week_day: weekday as Odoo selection string ("0"=Monday ..
 * "6"=Sunday). The caller supplies the datetime in the desired timezone.
 */
export function computeWeekDay(date: Date): string {
  // JS Date.getUTCDay(): 0=Sunday..6=Saturday -> Odoo: 0=Monday..6=Sunday
  const js = date.getUTCDay();
  return String((js + 6) % 7);
}

/** The guest leave message posted when a visitor leaves. */
export const VISITOR_LEFT_MESSAGE = 'Visitor left the conversation.';

/**
 * _get_channel_name: the channel name for a new livechat session.
 * Chatbot sessions use the script title; human sessions join the visitor name
 * and the agent's livechat username (or name) with a space.
 */
export function computeLivechatChannelName(input: {
  readonly operatorModel: 'chatbot.script' | 'res.users';
  readonly chatbotTitle?: string | null;
  readonly visitorDisplayName?: string | null;
  readonly guestName?: string | null;
  readonly agentLivechatUsername?: string | null;
  readonly agentName?: string | null;
}): string {
  if (input.operatorModel === 'chatbot.script') {
    return input.chatbotTitle || '';
  }
  const visitorName = input.visitorDisplayName || input.guestName || '';
  const agentName = input.agentLivechatUsername || input.agentName || '';
  return [visitorName, agentName].filter((part) => part !== '').join(' ');
}

export interface ChatbotRuleLike {
  readonly regexUrl?: string | null;
  readonly countryIds: readonly number[];
  readonly action: LivechatRuleAction;
  readonly chatbotEnabledCondition: ChatbotEnabledCondition;
  readonly chatbotScriptActive?: boolean;
  readonly chatbotScriptHasSteps?: boolean;
  readonly channelHasAvailableOperators: boolean;
  readonly sequence?: number;
}

/**
 * Pure predicate of im_livechat.channel.rule.match_rule for one rule against a
 * URL/country context. The caller is responsible for ordering (sequence asc)
 * and for applying the country-specific-then-fallback search strategy.
 */
export function ruleMatches(input: {
  readonly rule: ChatbotRuleLike;
  readonly url?: string | null;
  readonly countryId?: number | null;
}): boolean {
  const { rule, url, countryId } = input;
  const urlToMatch = url || '';
  let regex: RegExp;
  try {
    regex = new RegExp(rule.regexUrl || '');
  } catch {
    return false;
  }
  if (!regex.test(urlToMatch)) {
    return false;
  }
  // Country filter is handled by the candidate selection in Odoo; keep a
  // defensive check when a countryId is provided.
  if (countryId && rule.countryIds.length > 0 && !rule.countryIds.includes(countryId)) {
    return false;
  }
  if (rule.chatbotScriptActive === false) {
    return false;
  }
  if (rule.chatbotScriptHasSteps === false) {
    // Odoo: "if rule.chatbot_script_id and (not active or not script_step_ids): continue"
    return false;
  }
  if (
    rule.chatbotEnabledCondition === 'only_if_operator' &&
    !rule.channelHasAvailableOperators
  ) {
    return false;
  }
  if (
    rule.chatbotEnabledCondition === 'only_if_no_operator' &&
    rule.channelHasAvailableOperators
  ) {
    return false;
  }
  return true;
}

/**
 * Select the first matching rule given already-ordered candidates, applying the
 * same country-specific then fallback strategy as match_rule.
 */
export function matchRule<T extends ChatbotRuleLike>(input: {
  readonly rules: readonly T[];
  readonly url?: string | null;
  readonly countryId?: number | null;
}): T | null {
  const { rules, url, countryId } = input;
  const ordered = [...rules].sort((a, b) => (a.sequence ?? 10) - (b.sequence ?? 10));

  const matchIn = (candidates: readonly T[]): T | null => {
    for (const rule of candidates) {
      if (ruleMatches({ rule, url, countryId: null })) {
        return rule;
      }
    }
    return null;
  };

  if (countryId) {
    const countryRules = ordered.filter((r) => r.countryIds.includes(countryId));
    const matched = matchIn(countryRules);
    if (matched) {
      return matched;
    }
  }
  const fallback = ordered.filter((r) => r.countryIds.length === 0);
  return matchIn(fallback);
}

/** Digest KPI settings added by im_livechat. */
export function getLivechatDigestKpiSettings(): {
  readonly kpiAction: Record<string, string>;
  readonly isCrossCompany: readonly string[];
  readonly kpiSequence: Record<string, number>;
} {
  return {
    kpiAction: {
      kpi_livechat_conversations: 'im_livechat.im_livechat_report_channel_action',
      kpi_livechat_response: 'im_livechat.im_livechat_report_channel_time_to_answer_action',
    },
    isCrossCompany: ['kpi_livechat_rating', 'kpi_livechat_conversations', 'kpi_livechat_response'],
    kpiSequence: {
      kpi_livechat_rating: 9500,
      kpi_livechat_conversations: 9505,
      kpi_livechat_response: 9510,
    },
  };
}
