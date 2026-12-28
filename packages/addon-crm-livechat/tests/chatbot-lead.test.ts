import { describe, expect, test } from 'bun:test';

import {
  computeChatbotLeadName,
  computeChatbotLeadType,
  computeEffectiveChatbotTeam,
  htmlToPlainText,
  prepareChatbotCreateLeadValues,
  prepareChatbotLeadValues,
} from '../index';

// Odoo 20 source: odoo-old/addons/crm_livechat/models/chatbot_script_step.py
// _chatbot_crm_prepare_lead_values (:18-47), _process_step_create_lead (:56-82).
// Odoo tests: crm_livechat/tests/test_chatbot_lead.py.

const baseInput = {
  scriptTitle: 'Testing Bot',
  scriptModelName: 'chatbot.script',
  scriptId: 7n,
  crmTeam: { id: 10n, companyId: 1n, useLeads: false },
  partnerCompanyId: 1n,
  firstUserFreeInputBody: null,
  customerDescription: 'Customer: visitor\n',
  channelHistory: '<br/>Operator: hi',
  originChannelId: 99n,
  chatbotSourceId: 55n,
  groupUseLeadEnabled: false,
} as const;

describe('computeChatbotLeadName (chatbot_script_step.py:19-22)', () => {
  test('falls back to "<title>\'s New Lead" when there is no free input', () => {
    // test_chatbot_create_lead_public_user: name "Testing Bot's New Lead"
    expect(
      computeChatbotLeadName({ scriptTitle: 'Testing Bot', firstUserFreeInputBody: null }),
    ).toBe("Testing Bot's New Lead");
  });

  test('uses the first user free input body, html-stripped and truncated to 100 chars', () => {
    // test_create_lead_from_chatbot: free input becomes the lead name
    const body = "<p>I'd like to know more about the CRM application.</p>";
    expect(
      computeChatbotLeadName({ scriptTitle: 'Create lead bot', firstUserFreeInputBody: body }),
    ).toBe("I'd like to know more about the CRM application.");
  });

  test('truncates to 100 unicode chars', () => {
    const long = 'a'.repeat(120);
    expect(
      computeChatbotLeadName({ scriptTitle: 'Bot', firstUserFreeInputBody: long }),
    ).toHaveLength(100);
  });

  test('htmlToPlainText strips tags and decodes common entities', () => {
    expect(htmlToPlainText('Hello&nbsp;<b>world</b> &amp; &lt;you&gt;')).toBe(
      'Hello world & <you>',
    );
  });
});

describe('computeEffectiveChatbotTeam (chatbot_script_step.py:24-27)', () => {
  const team = { id: 10n, companyId: 2n, useLeads: true };

  test('clears team when partner company and team company differ', () => {
    // test_chatbot_create_lead_company: mismatched companies -> no team
    expect(computeEffectiveChatbotTeam({ crmTeam: team, partnerCompanyId: 1n })).toBeNull();
  });

  test('keeps team when companies match', () => {
    expect(computeEffectiveChatbotTeam({ crmTeam: team, partnerCompanyId: 2n })).toEqual(team);
  });

  test('keeps team when partner has no company', () => {
    expect(computeEffectiveChatbotTeam({ crmTeam: team, partnerCompanyId: null })).toEqual(team);
  });

  test('keeps team when team has no company', () => {
    const noCompanyTeam = { ...team, companyId: null };
    expect(computeEffectiveChatbotTeam({ crmTeam: noCompanyTeam, partnerCompanyId: 1n })).toEqual(
      noCompanyTeam,
    );
  });
});

describe('computeChatbotLeadType (chatbot_script_step.py:38-46)', () => {
  test('uses team.use_leads when an effective team is present', () => {
    expect(
      computeChatbotLeadType({
        effectiveTeam: { id: 1n, companyId: null, useLeads: true },
        crmTeamConfigured: true,
        groupUseLeadEnabled: false,
      }),
    ).toBe('lead');
    expect(
      computeChatbotLeadType({
        effectiveTeam: { id: 1n, companyId: null, useLeads: false },
        crmTeamConfigured: true,
        groupUseLeadEnabled: true,
      }),
    ).toBe('opportunity');
  });

  test('falls back to group_use_lead when no team is configured', () => {
    // test_chatbot_lead_no_team_public_user
    expect(
      computeChatbotLeadType({
        effectiveTeam: null,
        crmTeamConfigured: false,
        groupUseLeadEnabled: false,
      }),
    ).toBe('opportunity');
    expect(
      computeChatbotLeadType({
        effectiveTeam: null,
        crmTeamConfigured: false,
        groupUseLeadEnabled: true,
      }),
    ).toBe('lead');
  });

  test('leaves type unset when a configured team was cleared by company mismatch', () => {
    expect(
      computeChatbotLeadType({
        effectiveTeam: null,
        crmTeamConfigured: true,
        groupUseLeadEnabled: true,
      }),
    ).toBeUndefined();
  });
});

describe('prepareChatbotLeadValues (chatbot_script_step.py:18-47)', () => {
  test('builds lead values with utm reference, concatenated description and team id', () => {
    const values = prepareChatbotLeadValues(baseInput);
    expect(values).toEqual({
      description: 'Customer: visitor\n<br/>Operator: hi',
      name: "Testing Bot's New Lead",
      origin_channel_id: 99n,
      source_id: 55n,
      utm_reference: 'chatbot.script,7',
      team_id: 10n,
      user_id: false,
      type: 'opportunity',
    });
  });

  test('clears mismatched team and omits type when team was configured', () => {
    const values = prepareChatbotLeadValues({
      ...baseInput,
      crmTeam: { id: 10n, companyId: 2n, useLeads: true },
      partnerCompanyId: 1n,
      groupUseLeadEnabled: true,
    });
    expect(values.team_id).toBeNull();
    expect('type' in values).toBe(false);
  });

  test('uses group_use_lead when no team is configured', () => {
    const values = prepareChatbotLeadValues({
      ...baseInput,
      crmTeam: null,
      groupUseLeadEnabled: true,
    });
    expect(values.type).toBe('lead');
    expect(values.team_id).toBeNull();
  });
});

describe('prepareChatbotCreateLeadValues (chatbot_script_step.py:68-80)', () => {
  test('public user sets email/phone from customer values', () => {
    const values = prepareChatbotCreateLeadValues({
      ...baseInput,
      isPublicUser: true,
      customerEmail: 'test2@example.com',
      customerPhone: '+919876543210',
      partnerId: 33n,
    });
    expect(values.email_from).toBe('test2@example.com');
    expect(values.phone).toBe('+919876543210');
    expect('partner_id' in values).toBe(false);
  });

  test('logged-in user sets partner_id', () => {
    const values = prepareChatbotCreateLeadValues({
      ...baseInput,
      isPublicUser: false,
      customerEmail: 'test2@example.com',
      customerPhone: '+919876543210',
      partnerId: 33n,
    });
    expect(values.partner_id).toBe(33n);
    expect('email_from' in values).toBe(false);
  });
});
