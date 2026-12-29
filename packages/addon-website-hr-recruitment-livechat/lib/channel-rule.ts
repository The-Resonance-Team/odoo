// Pure ports of im_livechat channel rule matching used by
// website_hr_recruitment_livechat.
// Source: odoo-old/addons/im_livechat/models/im_livechat_channel.py:649-745
// (pinned Odoo 20 checkout, 67611077d3ee). The ORM search, country lookup and
// operator availability reads stay in the caller.

/** Odoo `im_livechat.channel.rule.action` selection. */
export type LivechatRuleAction =
  | 'display_button'
  | 'display_button_and_text'
  | 'auto_popup'
  | 'hide_button';

/** Odoo `im_livechat.channel.rule.chatbot_enabled_condition` selection. */
export type ChatbotEnabledCondition = 'always' | 'only_if_no_operator' | 'only_if_operator';

export interface LivechatChannelRule {
  /** `regex_url`; empty/undefined means "match any URL" (Odoo uses `""`). */
  readonly regexUrl?: string | null;
  readonly action: LivechatRuleAction;
  /** Delay in seconds before opening; meaningful when action is auto_popup. */
  readonly autoPopupTimer: number;
  readonly chatbotScriptId: string | null;
  readonly chatbotEnabledCondition: ChatbotEnabledCondition;
  /** Country ids the rule applies to; empty means global fallback. */
  readonly countryIds: readonly string[];
  /** Matching order; lower wins (Odoo `_order = 'sequence asc'`). */
  readonly sequence: number;
}

export interface ChatbotScriptRef {
  readonly id: string;
  readonly active: boolean;
  readonly stepCount: number;
}

export interface RuleMatchContext {
  /** The visited URL path; may be empty when coming from a referer (Odoo). */
  readonly url: string | null | undefined;
  /** Visitor country id, or null when GeoIP is unavailable. */
  readonly countryId?: string | null;
  /** Whether the channel currently has at least one available operator. */
  readonly hasAvailableOperator: boolean;
  /** Resolve a chatbot script referenced by a rule. */
  readonly getChatbotScript: (id: string) => ChatbotScriptRef | null;
}

/**
 * The URL predicate of `match_rule` (im_livechat_channel.py:700-703):
 * `re.search(rule.regex_url or "", url or "")` must match. An absent regex or
 * URL is treated as the empty string, so a rule with no regex matches any URL.
 */
export function matchesChannelRuleUrl(
  regexUrl: string | null | undefined,
  url: string | null | undefined,
): boolean {
  const pattern = regexUrl || '';
  const target = url || '';
  return new RegExp(pattern).test(target);
}

function isRuleEligible(rule: LivechatChannelRule, ctx: RuleMatchContext): boolean {
  if (!matchesChannelRuleUrl(rule.regexUrl, ctx.url)) {
    return false;
  }
  if (rule.chatbotScriptId) {
    const script = ctx.getChatbotScript(rule.chatbotScriptId);
    if (!script || !script.active || script.stepCount <= 0) {
      return false;
    }
  }
  if (rule.chatbotEnabledCondition === 'only_if_operator' && !ctx.hasAvailableOperator) {
    return false;
  }
  if (rule.chatbotEnabledCondition === 'only_if_no_operator' && ctx.hasAvailableOperator) {
    return false;
  }
  return true;
}

function sortBySequence(rules: readonly LivechatChannelRule[]): LivechatChannelRule[] {
  // Stable sort preserves input order for equal sequences, matching Python's
  // stable sort used by Odoo recordset ordering.
  return [...rules].sort((a, b) => a.sequence - b.sequence);
}

function matchIn(
  rules: readonly LivechatChannelRule[],
  ctx: RuleMatchContext,
): LivechatChannelRule | null {
  for (const rule of sortBySequence(rules)) {
    if (isRuleEligible(rule, ctx)) {
      return rule;
    }
  }
  return null;
}

/**
 * Pure port of `Im_LivechatChannelRule.match_rule`
 * (im_livechat_channel.py:689-734): country-specific rules are tried first
 * (only when a country is known), then rules with no countries. Within each
 * group rules are evaluated in sequence order and the first eligible rule wins.
 */
export function selectMatchingChannelRule(
  rules: readonly LivechatChannelRule[],
  ctx: RuleMatchContext,
): LivechatChannelRule | null {
  if (ctx.countryId) {
    const countryMatch = matchIn(
      rules.filter((r) => r.countryIds.includes(ctx.countryId as string)),
      ctx,
    );
    if (countryMatch) {
      return countryMatch;
    }
  }
  return matchIn(
    rules.filter((r) => r.countryIds.length === 0),
    ctx,
  );
}
