// Ports of the cross-model guards and card.campaign.tag defaults.
// Sources: ir_model.py:7-11, utm_source.py:7-15, card_campaign_tag.py:10-19.
import { describe, expect, test } from 'bun:test';

import {
  CARD_CAMPAIGN_DEFAULTS,
  CARD_CAMPAIGN_DEFAULT_TEXTS,
  CARD_TAG_COLOR_MAX,
  CARD_TAG_COLOR_MIN,
  CARD_TAG_NAME_UNIQUE_MESSAGE,
  CARD_TEMPLATE_COLOR_DEFAULTS,
  MARKETING_CARD_UTM_SOURCE_XML_ID,
  TEMPLATE_DIMENSIONS,
  TEMPLATE_RATIO,
  campaignIdsOnRemovedModels,
  cardCampaignDefaults,
  cardTagColorFromDraw,
  checkProtectedUtmSourceUnlink,
} from '../index';

describe('ir.model._delete_linked_campaigns (ir_model.py:7-11)', () => {
  test('selects campaigns of removed models only', () => {
    expect(
      campaignIdsOnRemovedModels(
        [
          { id: 1, resModel: 'event.track' },
          { id: 2, resModel: 'res.partner' },
          { id: 3, resModel: false },
          { id: 4, resModel: 'event.track' },
        ],
        ['event.track'],
      ),
    ).toEqual([1, 4]);
  });

  test('no removed model removes nothing', () => {
    expect(campaignIdsOnRemovedModels([{ id: 1, resModel: 'res.partner' }], [])).toEqual([]);
  });
});

describe('utm.source._unlink_except_utm_source_marketing_card (utm_source.py:7-15)', () => {
  const source = { id: 42, name: 'Marketing Card' };

  test('the xml id is the marketing card source', () => {
    expect(MARKETING_CARD_UTM_SOURCE_XML_ID).toBe('marketing_card.utm_source_marketing_card');
  });

  test("blocks deleting the protected source with Odoo's message", () => {
    expect(checkProtectedUtmSourceUnlink(source, [1, 42])).toBe(
      "The UTM source 'Marketing Card' cannot be deleted as it is used to promote marketing cards campaigns.",
    );
  });

  test('allows other sources and a missing protected record', () => {
    expect(checkProtectedUtmSourceUnlink(source, [1, 2])).toBeNull();
    expect(checkProtectedUtmSourceUnlink(false, [42])).toBeNull();
  });
});

describe('card.template constants (card_template.py:7-22)', () => {
  test('image dimensions and ratio', () => {
    expect(TEMPLATE_DIMENSIONS).toEqual([600, 315]);
    expect(TEMPLATE_RATIO).toBeCloseTo(40 / 21);
  });

  test('color defaults', () => {
    expect(CARD_TEMPLATE_COLOR_DEFAULTS).toEqual({
      primaryColor: '#f9f9f9',
      secondaryColor: '#000000',
      primaryTextColor: '#000000',
      secondaryTextColor: '#ffffff',
    });
  });
});

describe('card.campaign defaults (card_campaign.py:17-94)', () => {
  test('active, user, first template and the English text defaults', () => {
    expect(CARD_CAMPAIGN_DEFAULTS).toEqual({ active: true });
    expect(cardCampaignDefaults(7, 3)).toEqual({ active: true, userId: 7, cardTemplateId: 3 });
    expect(cardCampaignDefaults(7, false).cardTemplateId).toBe(false);
    expect(CARD_CAMPAIGN_DEFAULT_TEXTS).toEqual({
      contentHeader: 'Card Title',
      contentSection: 'Details',
      requestTitle: 'Help us share the news',
    });
  });
});

describe('card.campaign.tag defaults (card_campaign_tag.py:10-19)', () => {
  test('the color range is the inclusive randint(1, 11)', () => {
    expect([CARD_TAG_COLOR_MIN, CARD_TAG_COLOR_MAX]).toEqual([1, 11]);
    expect(cardTagColorFromDraw(0)).toBe(1);
    expect(cardTagColorFromDraw(0.5)).toBe(6);
    expect(cardTagColorFromDraw(0.999_999)).toBe(11);
  });

  test('a draw outside [0, 1) is rejected', () => {
    expect(() => cardTagColorFromDraw(1)).toThrow(RangeError);
    expect(() => cardTagColorFromDraw(-0.1)).toThrow(RangeError);
  });

  test('the unique name message is kept', () => {
    expect(CARD_TAG_NAME_UNIQUE_MESSAGE).toBe('Tags may not reuse existing names.');
  });
});
