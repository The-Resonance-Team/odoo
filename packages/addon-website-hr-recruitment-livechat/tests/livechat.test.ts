import { describe, expect, test } from 'bun:test';

import {
  JOBS_BOT_SCRIPT,
  JOBS_BOT_SCRIPT_XML_ID,
  RECRUITMENT_JOBS_LIVECHAT_RULE,
  matchesChannelRuleUrl,
  selectMatchingChannelRule,
} from '../index';
import type { ChatbotScriptRef, LivechatChannelRule } from '../index';

// Odoo 20 sources (pinned 67611077d3ee):
// - addons/im_livechat/models/im_livechat_channel.py
//   Im_LivechatChannelRule.match_rule :689-734, _check_regex_url :680-687
// - addons/website_hr_recruitment_livechat/__manifest__.py
// - addons/website_hr_recruitment_livechat/data/website_hr_recruitment_livechat_chatbot_demo.xml

const jobsBot: ChatbotScriptRef = { id: JOBS_BOT_SCRIPT_XML_ID, active: true, stepCount: 31 };

describe('matchesChannelRuleUrl (im_livechat_channel.py:700-703)', () => {
  test('searches the regex anywhere in the URL (re.search semantics)', () => {
    expect(matchesChannelRuleUrl('/jobs$', '/jobs')).toBe(true);
    expect(matchesChannelRuleUrl('/jobs$', '/en/jobs')).toBe(true);
  });

  test('rejects URLs that do not match the regex', () => {
    expect(matchesChannelRuleUrl('/jobs$', '/jobs/1')).toBe(false);
    expect(matchesChannelRuleUrl('/jobs$', '/jobs?department=rd')).toBe(false);
    expect(matchesChannelRuleUrl('/jobs$', '/contactus')).toBe(false);
  });

  test('an empty or missing regex matches any URL, including an empty one', () => {
    // Odoo: rule.regex_url or "" / url or "" so re.search("", "") matches.
    expect(matchesChannelRuleUrl('', '/anything')).toBe(true);
    expect(matchesChannelRuleUrl(null, '/anything')).toBe(true);
    expect(matchesChannelRuleUrl(undefined, '')).toBe(true);
    expect(matchesChannelRuleUrl(null, null)).toBe(true);
  });

  test('a missing URL is treated as the empty string', () => {
    expect(matchesChannelRuleUrl('/jobs$', null)).toBe(false);
    expect(matchesChannelRuleUrl('/jobs$', undefined)).toBe(false);
    expect(matchesChannelRuleUrl('', null)).toBe(true);
  });
});

describe('selectMatchingChannelRule (im_livechat_channel.py:689-734)', () => {
  const baseRule: LivechatChannelRule = {
    regexUrl: '/jobs$',
    action: 'auto_popup',
    autoPopupTimer: 2,
    chatbotScriptId: JOBS_BOT_SCRIPT_XML_ID,
    chatbotEnabledCondition: 'always',
    countryIds: [],
    sequence: 10,
  };

  const ctx = (overrides: Partial<Parameters<typeof selectMatchingChannelRule>[1]> = {}) => ({
    url: '/jobs',
    countryId: null,
    hasAvailableOperator: true,
    getChatbotScript: (id: string) => (id === JOBS_BOT_SCRIPT_XML_ID ? jobsBot : null),
    ...overrides,
  });

  test('selects the matching rule', () => {
    expect(selectMatchingChannelRule([baseRule], ctx())).toEqual(baseRule);
  });

  test('skips a rule whose URL does not match', () => {
    expect(selectMatchingChannelRule([baseRule], ctx({ url: '/contactus' }))).toBeNull();
  });

  test('evaluates rules in sequence order (lowest first)', () => {
    const late: LivechatChannelRule = { ...baseRule, sequence: 20, action: 'display_button' };
    const early: LivechatChannelRule = { ...baseRule, sequence: 5, action: 'hide_button' };
    expect(selectMatchingChannelRule([late, early], ctx())).toEqual(early);
  });

  test('country-specific rules are tried before global rules', () => {
    const globalRule: LivechatChannelRule = { ...baseRule, countryIds: [], sequence: 1 };
    const countryRule: LivechatChannelRule = { ...baseRule, countryIds: ['be'], sequence: 99 };
    expect(selectMatchingChannelRule([globalRule, countryRule], ctx({ countryId: 'be' }))).toEqual(
      countryRule,
    );
    expect(selectMatchingChannelRule([globalRule, countryRule], ctx({ countryId: 'us' }))).toEqual(
      globalRule,
    );
  });

  test('falls back to a global rule when no country-specific rule matches', () => {
    const countryRule: LivechatChannelRule = {
      ...baseRule,
      countryIds: ['be'],
      regexUrl: '/other$',
    };
    const globalRule: LivechatChannelRule = { ...baseRule, countryIds: [] };
    expect(selectMatchingChannelRule([countryRule, globalRule], ctx({ countryId: 'be' }))).toEqual(
      globalRule,
    );
  });

  test('skips a rule whose chatbot is missing, inactive, or has no steps', () => {
    expect(selectMatchingChannelRule([baseRule], ctx({ getChatbotScript: () => null }))).toBeNull();
    expect(
      selectMatchingChannelRule(
        [baseRule],
        ctx({ getChatbotScript: () => ({ ...jobsBot, active: false }) }),
      ),
    ).toBeNull();
    expect(
      selectMatchingChannelRule(
        [baseRule],
        ctx({ getChatbotScript: () => ({ ...jobsBot, stepCount: 0 }) }),
      ),
    ).toBeNull();
  });

  test('applies chatbot_enabled_condition against operator availability', () => {
    const onlyIfNoOperator: LivechatChannelRule = {
      ...baseRule,
      chatbotEnabledCondition: 'only_if_no_operator',
    };
    const onlyIfOperator: LivechatChannelRule = {
      ...baseRule,
      chatbotEnabledCondition: 'only_if_operator',
    };
    expect(
      selectMatchingChannelRule([onlyIfNoOperator], ctx({ hasAvailableOperator: true })),
    ).toBeNull();
    expect(
      selectMatchingChannelRule([onlyIfNoOperator], ctx({ hasAvailableOperator: false })),
    ).toEqual(onlyIfNoOperator);
    expect(
      selectMatchingChannelRule([onlyIfOperator], ctx({ hasAvailableOperator: false })),
    ).toBeNull();
    expect(
      selectMatchingChannelRule([onlyIfOperator], ctx({ hasAvailableOperator: true })),
    ).toEqual(onlyIfOperator);
  });

  test('a rule with no chatbot is not gated by chatbot state', () => {
    const noBot: LivechatChannelRule = { ...baseRule, chatbotScriptId: null };
    expect(selectMatchingChannelRule([noBot], ctx({ getChatbotScript: () => null }))).toEqual(
      noBot,
    );
  });
});

describe('RECRUITMENT_JOBS_LIVECHAT_RULE (demo data, demo.xml)', () => {
  test('matches the source channel rule values', () => {
    expect(RECRUITMENT_JOBS_LIVECHAT_RULE).toEqual({
      regexUrl: '/jobs$',
      action: 'auto_popup',
      autoPopupTimer: 2,
      chatbotScriptId: JOBS_BOT_SCRIPT_XML_ID,
      chatbotEnabledCondition: 'always',
      countryIds: [],
      sequence: 10,
    });
  });

  test('applies on the jobs page and not on a job detail page', () => {
    const ctx = {
      url: '/jobs',
      countryId: null,
      hasAvailableOperator: false,
      getChatbotScript: (id: string) => (id === JOBS_BOT_SCRIPT_XML_ID ? jobsBot : null),
    };
    expect(selectMatchingChannelRule([RECRUITMENT_JOBS_LIVECHAT_RULE], ctx)).toEqual(
      RECRUITMENT_JOBS_LIVECHAT_RULE,
    );
    expect(
      selectMatchingChannelRule([RECRUITMENT_JOBS_LIVECHAT_RULE], {
        ...ctx,
        url: '/jobs/developer-1',
      }),
    ).toBeNull();
  });
});

describe('JOBS_BOT_SCRIPT (demo data, demo.xml)', () => {
  test('matches the source script identity', () => {
    expect(JOBS_BOT_SCRIPT.xmlId).toBe(JOBS_BOT_SCRIPT_XML_ID);
    expect(JOBS_BOT_SCRIPT.title).toBe('Jobs Bot');
    expect(JOBS_BOT_SCRIPT.imagePath).toBe('mail/static/src/img/odoobot.webp');
  });

  test('contains the 31 steps and 13 answers from the demo XML', () => {
    expect(JOBS_BOT_SCRIPT.steps).toHaveLength(31);
    expect(JOBS_BOT_SCRIPT.answers).toHaveLength(13);
  });

  test('keeps the entry step and the three department branches', () => {
    expect(JOBS_BOT_SCRIPT.steps[0]).toMatchObject({
      sequence: 1,
      stepType: 'free_input_single',
      message: 'Hello, can I help you find the perfect job?',
    });
    const departmentNames = JOBS_BOT_SCRIPT.answers
      .filter((a) => a.stepXmlId === 'chatbot_script_website_hr_recruitment_department')
      .sort((a, b) => a.sequence - b.sequence)
      .map((a) => a.name);
    expect(departmentNames).toEqual(['Sales', 'Services', 'R&D']);
  });

  test('routes the "discover by myself" answers to the source job refs', () => {
    const redirects = JOBS_BOT_SCRIPT.answers
      .filter((a) => a.redirectLinkJobXmlId)
      .map((a) => [a.xmlId, a.redirectLinkJobXmlId]);
    expect(redirects).toEqual([
      ['chatbot_script_website_hr_recruitment_sales_chat_hr_no', 'hr.job_marketing'],
      ['chatbot_script_website_hr_recruitment_service_community_chat_hr_no', 'hr.job_marketing'],
      ['chatbot_script_website_hr_recruitment_services_consultant_chat_hr_no', 'hr.job_consultant'],
      ['chatbot_script_website_hr_recruitment_rd_chat_hr_no', 'hr.job_developer'],
    ]);
  });

  test('every answer references a known step and every triggering answer is known', () => {
    const stepIds = new Set(JOBS_BOT_SCRIPT.steps.map((s) => s.xmlId));
    const answerIds = new Set(JOBS_BOT_SCRIPT.answers.map((a) => a.xmlId));
    for (const answer of JOBS_BOT_SCRIPT.answers) {
      expect(stepIds.has(answer.stepXmlId)).toBe(true);
    }
    for (const step of JOBS_BOT_SCRIPT.steps) {
      for (const trigger of step.triggeringAnswerXmlIds) {
        expect(answerIds.has(trigger)).toBe(true);
      }
    }
  });
});
