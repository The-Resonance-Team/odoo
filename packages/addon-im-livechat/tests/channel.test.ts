import { describe, expect, test } from 'bun:test';

import {
  areYouInside,
  computeDurationHours,
  computeHasCall,
  computeHelpStatus,
  computeIsSessionEscalated,
  computeLivechatChannelName,
  computeLivechatOutcome,
  computeMemberSessionDurationHours,
  computeStartHour,
  computeWeekDay,
  DEFAULT_BUTTON_TEXT,
  DEFAULT_WELCOME_MESSAGE,
  getLivechatDigestKpiSettings,
  matchRule,
  OPERATOR_BUFFER_TIME_SECONDS,
  ratingSelectionToPercentage,
  ruleMatches,
  VISITOR_LEFT_MESSAGE,
} from '../index';

// Odoo 20 source: odoo-old/addons/im_livechat/models/im_livechat_channel.py,
// discuss_channel.py, im_livechat_channel_member_history.py, digest.py (pinned 67611077d3ee).

describe('channel constants/defaults', () => {
  test('buffer time and default texts match Odoo', () => {
    expect(OPERATOR_BUFFER_TIME_SECONDS).toBe(120);
    expect(DEFAULT_BUTTON_TEXT).toBe('Need help? Chat with us.');
    expect(DEFAULT_WELCOME_MESSAGE).toBe('How may I help you?');
  });
});

describe('areYouInside (_are_you_inside)', () => {
  test('true when user is in operator list', () => {
    expect(areYouInside(2, [1, 2, 3])).toBe(true);
    expect(areYouInside(9, [1, 2, 3])).toBe(false);
  });
});

describe('ratingSelectionToPercentage', () => {
  test('maps 1/3/5 to 0/50/100 like Odoo', () => {
    expect(ratingSelectionToPercentage('1')).toBe(0);
    expect(ratingSelectionToPercentage('3')).toBe(50);
    expect(ratingSelectionToPercentage('5')).toBe(100);
  });

  test('falsy rating returns null', () => {
    expect(ratingSelectionToPercentage(null)).toBeNull();
    expect(ratingSelectionToPercentage(false)).toBeNull();
    expect(ratingSelectionToPercentage(undefined)).toBeNull();
  });
});

describe('computeLivechatOutcome / computeIsSessionEscalated', () => {
  test('escalated wins over failure', () => {
    expect(computeLivechatOutcome({ isEscalated: true, failure: 'no_answer' })).toBe('escalated');
  });

  test('non-escalated carries failure', () => {
    expect(computeLivechatOutcome({ isEscalated: false, failure: 'no_agent' })).toBe('no_agent');
    expect(computeLivechatOutcome({ isEscalated: false, failure: null })).toBeNull();
  });

  test('more than one agent history means escalated', () => {
    expect(computeIsSessionEscalated(1)).toBe(false);
    expect(computeIsSessionEscalated(2)).toBe(true);
  });
});

describe('duration and date helpers', () => {
  test('computeDurationHours returns hours', () => {
    const start = Date.UTC(2026, 0, 1, 10, 0, 0);
    const end = Date.UTC(2026, 0, 1, 11, 30, 0);
    expect(computeDurationHours(start, end)).toBe(1.5);
  });

  test('computeMemberSessionDurationHours clamps negative to 0', () => {
    const now = Date.UTC(2026, 0, 1, 10, 0, 0);
    expect(computeMemberSessionDurationHours({ createDateMs: now, nowMs: now - 3600000 })).toBe(0);
  });

  test('computeStartHour and computeWeekDay use UTC components', () => {
    // 2026-05-07 is a Thursday (Odoo weekday "3")
    const d = new Date(Date.UTC(2026, 4, 7, 14, 5, 0));
    expect(computeStartHour(d)).toBe(14);
    expect(computeWeekDay(d)).toBe('3');
  });
});

describe('computeLivechatChannelName (_get_channel_name)', () => {
  test('chatbot session uses chatbot title', () => {
    expect(
      computeLivechatChannelName({ operatorModel: 'chatbot.script', chatbotTitle: 'Welcome Bot' }),
    ).toBe('Welcome Bot');
  });

  test('human session joins visitor and agent names', () => {
    expect(
      computeLivechatChannelName({
        operatorModel: 'res.users',
        visitorDisplayName: 'Visitor',
        agentLivechatUsername: 'Joel',
        agentName: 'Joel Willis',
      }),
    ).toBe('Visitor Joel');
  });

  test('falls back to guest name and agent name', () => {
    expect(
      computeLivechatChannelName({
        operatorModel: 'res.users',
        guestName: 'Guest 1',
        agentName: 'Admin',
      }),
    ).toBe('Guest 1 Admin');
  });
});

describe('rule matching (match_rule predicate)', () => {
  test('matches URL regex and chatbot/operator conditions', () => {
    const rule = {
      regexUrl: '^/shop',
      countryIds: [],
      action: 'display_button' as const,
      chatbotEnabledCondition: 'always' as const,
      chatbotScriptActive: true,
      chatbotScriptHasSteps: true,
      channelHasAvailableOperators: false,
      sequence: 10,
    };
    expect(ruleMatches({ rule, url: '/shop/page' })).toBe(true);
    expect(ruleMatches({ rule, url: '/contact' })).toBe(false);
  });

  test('only_if_operator requires available operators', () => {
    const rule = {
      regexUrl: '',
      countryIds: [],
      action: 'display_button' as const,
      chatbotEnabledCondition: 'only_if_operator' as const,
      channelHasAvailableOperators: false,
    };
    expect(ruleMatches({ rule, url: '/' })).toBe(false);
    expect(ruleMatches({ rule: { ...rule, channelHasAvailableOperators: true }, url: '/' })).toBe(
      true,
    );
  });

  test('matchRule prefers country-specific rule then fallback', () => {
    const countryRule = {
      regexUrl: '',
      countryIds: [2],
      action: 'hide_button' as const,
      chatbotEnabledCondition: 'always' as const,
      channelHasAvailableOperators: true,
      sequence: 5,
    };
    const fallback = {
      regexUrl: '',
      countryIds: [],
      action: 'display_button' as const,
      chatbotEnabledCondition: 'always' as const,
      channelHasAvailableOperators: true,
      sequence: 1,
    };
    const matched = matchRule({ rules: [fallback, countryRule], url: '/', countryId: 2 });
    expect(matched?.action).toBe('hide_button');
  });
});

describe('member history helpers', () => {
  test('computeHelpStatus only applies to agents', () => {
    expect(
      computeHelpStatus({
        livechatMemberType: 'agent',
        historyId: 10,
        requestingHelpHistoryId: 10,
        providingHelpHistoryId: 11,
      }),
    ).toBe('requested');
    expect(
      computeHelpStatus({
        livechatMemberType: 'agent',
        historyId: 11,
        requestingHelpHistoryId: 10,
        providingHelpHistoryId: 11,
      }),
    ).toBe('provided');
    expect(
      computeHelpStatus({
        livechatMemberType: 'visitor',
        historyId: 10,
        requestingHelpHistoryId: 10,
      }),
    ).toBeNull();
  });

  test('computeHasCall and call duration', () => {
    expect(computeHasCall(0)).toBe(0);
    expect(computeHasCall(2)).toBe(1);
  });
});

describe('digest livechat settings', () => {
  test('kpi actions/sequences/cross-company match Odoo', () => {
    expect(getLivechatDigestKpiSettings()).toEqual({
      kpiAction: {
        kpi_livechat_conversations: 'im_livechat.im_livechat_report_channel_action',
        kpi_livechat_response: 'im_livechat.im_livechat_report_channel_time_to_answer_action',
      },
      isCrossCompany: [
        'kpi_livechat_rating',
        'kpi_livechat_conversations',
        'kpi_livechat_response',
      ],
      kpiSequence: {
        kpi_livechat_rating: 9500,
        kpi_livechat_conversations: 9505,
        kpi_livechat_response: 9510,
      },
    });
  });
});

describe('misc', () => {
  test('visitor left message matches Odoo', () => {
    expect(VISITOR_LEFT_MESSAGE).toBe('Visitor left the conversation.');
  });
});
