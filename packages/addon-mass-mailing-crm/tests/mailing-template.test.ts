import { describe, expect, test } from 'bun:test';

import { buildMailingTemplateWithLeadsAction } from '../index';

describe('buildMailingTemplateWithLeadsAction', () => {
  test('uses default team alias when present', () => {
    const action = buildMailingTemplateWithLeadsAction({
      defaultTeamAliasEmail: 'team@example.com',
      userSaleTeamAliasEmail: 'user@example.com',
      mailingModelId: 42,
    });
    expect(action.context.default_reply_to).toBe('team@example.com');
    expect(action.context.default_mailing_model_id).toBe(42);
    expect(action.name).toBe('Lead Recall');
  });

  test('falls back to user sale team alias', () => {
    const action = buildMailingTemplateWithLeadsAction({
      defaultTeamAliasEmail: null,
      userSaleTeamAliasEmail: 'user@example.com',
      mailingModelId: 1,
    });
    expect(action.context.default_reply_to).toBe('user@example.com');
  });

  test('false when neither present', () => {
    const action = buildMailingTemplateWithLeadsAction({
      defaultTeamAliasEmail: false,
      userSaleTeamAliasEmail: null,
      mailingModelId: 1,
    });
    expect(action.context.default_reply_to).toBe(false);
  });

  test('empty string falls through', () => {
    const action = buildMailingTemplateWithLeadsAction({
      defaultTeamAliasEmail: '',
      userSaleTeamAliasEmail: 'user@example.com',
      mailingModelId: 1,
    });
    expect(action.context.default_reply_to).toBe('user@example.com');
  });
});
