// Ports discuss.channel._convert_visitor_to_lead overlay.
// Source: odoo-old/addons/website_crm_livechat/models/discuss_channel.py:10-20
// No dedicated Odoo test; cases derive from the source.
import { describe, expect, test } from 'bun:test';

import { planConvertVisitorToLeadOverlay } from '../index';

describe('planConvertVisitorToLeadOverlay (discuss_channel.py:10-20)', () => {
  test('links the lead to the visitor and fills missing country from visitor', () => {
    expect(
      planConvertVisitorToLeadOverlay({
        lead: { id: 100n, countryId: null },
        visitor: { id: 7n, countryId: 44n },
      }),
    ).toEqual({
      visitorLeadCommand: [4, 100n],
      leadCountryId: 44n,
      leadCountryChanged: true,
    });
  });

  test('keeps the lead country when it is already set', () => {
    expect(
      planConvertVisitorToLeadOverlay({
        lead: { id: 100n, countryId: 1n },
        visitor: { id: 7n, countryId: 44n },
      }),
    ).toEqual({
      visitorLeadCommand: [4, 100n],
      leadCountryId: 1n,
      leadCountryChanged: false,
    });
  });

  test('links the visitor even when neither has a country', () => {
    expect(
      planConvertVisitorToLeadOverlay({
        lead: { id: 100n, countryId: null },
        visitor: { id: 7n, countryId: null },
      }),
    ).toEqual({
      visitorLeadCommand: [4, 100n],
      leadCountryId: null,
      leadCountryChanged: false,
    });
  });

  test('returns a no-op when there is no livechat visitor', () => {
    expect(
      planConvertVisitorToLeadOverlay({
        lead: { id: 100n, countryId: 1n },
        visitor: null,
      }),
    ).toEqual({
      visitorLeadCommand: null,
      leadCountryId: 1n,
      leadCountryChanged: false,
    });
  });
});
