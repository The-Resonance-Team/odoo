import { describe, expect, test } from 'bun:test';

import {
  CREATE_ORIGIN_CHANNEL_ACCESS_ERROR,
  WRITE_ORIGIN_CHANNEL_ACCESS_ERROR,
  buildLeadCommandHelpMessage,
  buildLeadCreatedNotification,
  canLinkOriginChannel,
  computeHasCrmLead,
  originChannelIdForWrite,
  originChannelIdsForCreate,
  parseLeadCommand,
  pickLivechatLeadCustomer,
  prepareLeadValuesFromChannel,
  shouldStoreLivechatLeadOpportunities,
} from '../index';

// Odoo 20 sources:
// - odoo-old/addons/crm_livechat/models/discuss_channel.py
// - odoo-old/addons/crm_livechat/models/crm_lead.py
// Odoo tests: test_crm_lead.py, test_discuss_channel_access.py

describe('parseLeadCommand (discuss_channel.py:37-60)', () => {
  test('bare /lead shows help', () => {
    expect(parseLeadCommand('/lead')).toEqual({ kind: 'help' });
    expect(parseLeadCommand('  /lead  ')).toEqual({ kind: 'help' });
  });

  test('command with a title creates a lead and keeps the original key', () => {
    expect(parseLeadCommand('/lead TestLead command')).toEqual({
      kind: 'create',
      key: '/lead TestLead command',
    });
  });
});

describe('lead command messages (discuss_channel.py:41-59)', () => {
  test('help message contains the /lead usage', () => {
    expect(buildLeadCommandHelpMessage()).toBe(
      'Create a new lead with: <pre>/lead <i>lead title</i></pre>',
    );
  });

  test('notification wraps the lead link', () => {
    expect(buildLeadCreatedNotification('<a href="/lead/1">BobLead</a>')).toBe(
      '<div class="o_mail_notification" data-oe-type="create-lead">created a new lead: <a href="/lead/1">BobLead</a></div>',
    );
  });
});

describe('pickLivechatLeadCustomer (discuss_channel.py:70-73)', () => {
  test('uses the first livechat customer partner', () => {
    expect(
      pickLivechatLeadCustomer({
        livechatCustomerPartnerIds: [{ id: 5n }, { id: 6n }],
        hasWhatsappPartnerField: true,
        whatsappPartnerId: 9n,
      }),
    ).toBe(5n);
  });

  test('falls back to whatsapp_partner_id when field exists and no livechat customer', () => {
    // test_convert_whatsapp_visitor_to_lead
    expect(
      pickLivechatLeadCustomer({
        livechatCustomerPartnerIds: [],
        hasWhatsappPartnerField: true,
        whatsappPartnerId: 9n,
      }),
    ).toBe(9n);
  });

  test('returns null when no customer and no whatsapp field/value', () => {
    expect(
      pickLivechatLeadCustomer({
        livechatCustomerPartnerIds: [],
        hasWhatsappPartnerField: false,
        whatsappPartnerId: null,
      }),
    ).toBeNull();
  });
});

describe('prepareLeadValuesFromChannel (discuss_channel.py:69-83)', () => {
  test('overlays origin, partner and history; adds livechat UTMs for livechat channels', () => {
    const values = prepareLeadValuesFromChannel({
      baseValues: { name: 'TestLead command' },
      channelId: 77n,
      channelType: 'livechat',
      livechatCustomerPartnerIds: [{ id: 5n }],
      hasWhatsappPartnerField: false,
      whatsappPartnerId: null,
      channelHistory: 'history',
      livechatSourceId: 11n,
      websiteMediumId: 22n,
    });
    expect(values).toEqual({
      name: 'TestLead command',
      origin_channel_id: 77n,
      partner_id: 5n,
      description: 'history',
      source_id: 11n,
      medium_id: 22n,
    });
  });

  test('does not add UTMs for non-livechat channels', () => {
    const values = prepareLeadValuesFromChannel({
      baseValues: { name: 'WA lead' },
      channelId: 77n,
      channelType: 'whatsapp',
      livechatCustomerPartnerIds: [],
      hasWhatsappPartnerField: true,
      whatsappPartnerId: 9n,
      channelHistory: 'history',
      livechatSourceId: 11n,
      websiteMediumId: 22n,
    });
    expect(values.source_id).toBeUndefined();
    expect(values.medium_id).toBeUndefined();
    expect(values.partner_id).toBe(9n);
  });
});

describe('computeHasCrmLead / shouldStoreLivechatLeadOpportunities', () => {
  test('has_crm_lead is true when there are leads', () => {
    expect(computeHasCrmLead(0)).toBe(false);
    expect(computeHasCrmLead(2)).toBe(true);
  });

  test('store extra opportunity_ids only with crm.lead read access', () => {
    // discuss_channel.py:89-95
    expect(shouldStoreLivechatLeadOpportunities({ hasCrmLeadReadAccess: false })).toBe(false);
    expect(shouldStoreLivechatLeadOpportunities({ hasCrmLeadReadAccess: true })).toBe(true);
  });
});

describe('origin channel access guards (crm_lead.py:18-39)', () => {
  test('collects truthy origin channel ids for create', () => {
    expect(
      originChannelIdsForCreate([
        { name: 'a' },
        { name: 'b', origin_channel_id: 4n },
        { name: 'c', origin_channel_id: 5 },
        { name: 'd', origin_channel_id: 0 },
      ]),
    ).toEqual([4n, 5n]);
  });

  test('reads a truthy origin channel id for write', () => {
    expect(originChannelIdForWrite({ origin_channel_id: 9n })).toBe(9n);
    expect(originChannelIdForWrite({ origin_channel_id: 9 })).toBe(9n);
    expect(originChannelIdForWrite({ origin_channel_id: false })).toBeNull();
    expect(originChannelIdForWrite({})).toBeNull();
  });

  test('canLinkOriginChannel mirrors has_access(read)', () => {
    expect(canLinkOriginChannel({ hasChannelReadAccess: true })).toBe(true);
    expect(canLinkOriginChannel({ hasChannelReadAccess: false })).toBe(false);
  });

  test('error messages match Odoo', () => {
    expect(CREATE_ORIGIN_CHANNEL_ACCESS_ERROR).toBe(
      "You cannot create leads linked to channels you don't have access to.",
    );
    expect(WRITE_ORIGIN_CHANNEL_ACCESS_ERROR).toBe(
      "You cannot update a lead and link it to a channel you don't have access to.",
    );
  });
});
