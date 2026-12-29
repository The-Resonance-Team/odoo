// Ports of card.campaign computes, onchange, validation and link tracker plans.
// Odoo cases: tests/test_campaign.py::test_campaign_stats_multi_lang_overlap
// (:395-438) and ::test_campaign (:184-271). The rest derive from the source.
import { describe, expect, test } from 'bun:test';

import {
  CARD_MODEL_DEPENDENT_FIELDS,
  CARD_RENDER_BATCH_SIZE,
  CARD_TARGET_MODELS,
  campaignResModel,
  canRenderCardImage,
  cardCampaignTargetUrl,
  cardRecordUrl,
  cardTargetModelSelection,
  cardUrlFromResId,
  checkModelChangeWithCards,
  computeCardStats,
  countMailingsByCampaign,
  missingCardResIds,
  planCampaignLinkTracker,
  planModelOnchange,
  targetUrlPlaceholderKind,
  type CardStatsInput,
} from '../index';

type Status = 'shared' | 'visited' | false;

function statuses(count: number, status: Status): Status[] {
  return Array.from({ length: count }, () => status);
}

function cards(status: readonly Status[], campaignId = 1): CardStatsInput[] {
  return status.map((shareStatus, index) => ({
    campaignId,
    resId: index + 1,
    shareStatus,
    active: true,
  }));
}

function oneCampaign(input: CardStatsInput[]) {
  return computeCardStats([1], input).get(1);
}

describe('_get_model_selection (card_campaign.py:20-27)', () => {
  test('keeps allowed models in ir.model order', () => {
    expect(CARD_TARGET_MODELS).toEqual([
      'event.booth',
      'event.track',
      'event.registration',
      'event.sponsor',
      'res.partner',
    ]);
    expect(
      cardTargetModelSelection([
        { model: 'res.partner', name: 'Contact' },
        { model: 'res.users', name: 'User' },
        { model: 'event.track', name: 'Track' },
      ]),
    ).toEqual([
      { model: 'res.partner', name: 'Contact' },
      { model: 'event.track', name: 'Track' },
    ]);
  });
});

describe('_compute_card_stats (card_campaign.py:96-143)', () => {
  test('one row per res_id, shared implies click and share', () => {
    expect(
      oneCampaign([
        { campaignId: 1, resId: 1, shareStatus: 'shared', active: true },
        { campaignId: 1, resId: 2, shareStatus: 'visited', active: true },
        { campaignId: 1, resId: 3, shareStatus: false, active: true },
        { campaignId: 1, resId: 4, shareStatus: 'shared', active: false },
      ]),
    ).toEqual({ cardCount: 3, cardClickCount: 2, cardShareCount: 1 });
  });

  test('a campaign without cards is zeroed', () => {
    expect(computeCardStats([1, 2], []).get(2)).toEqual({
      cardCount: 0,
      cardClickCount: 0,
      cardShareCount: 0,
    });
  });

  test('DISTINCT ON res_id is across campaigns, like the SQL', () => {
    const stats = computeCardStats(
      [1, 2],
      [
        { campaignId: 1, resId: 5, shareStatus: false, active: true },
        { campaignId: 2, resId: 5, shareStatus: 'shared', active: true },
      ],
    );
    expect(stats.get(1)).toEqual({ cardCount: 0, cardClickCount: 0, cardShareCount: 0 });
    expect(stats.get(2)).toEqual({ cardCount: 1, cardClickCount: 1, cardShareCount: 1 });
  });

  test('multi-language overlap keeps the best status (test_campaign.py:395-438)', () => {
    const fr = [...statuses(2, false), ...statuses(8, 'visited'), ...statuses(10, 'shared')];
    const nl = statuses(20, false);
    const combined = () => [...cards(fr), ...cards(nl)];

    expect(oneCampaign(combined())).toEqual({
      cardCount: 20,
      cardClickCount: 18,
      cardShareCount: 10,
    });

    for (let index = 2; index < 7; index += 1) {
      nl[index] = 'shared';
    }
    expect(oneCampaign(combined())).toEqual({
      cardCount: 20,
      cardClickCount: 18,
      cardShareCount: 15,
    });

    nl[0] = 'visited';
    nl[1] = 'shared';
    expect(oneCampaign(combined())).toEqual({
      cardCount: 20,
      cardClickCount: 20,
      cardShareCount: 16,
    });

    nl[10] = 'visited';
    nl[11] = false;
    expect(oneCampaign(combined())).toEqual({
      cardCount: 20,
      cardClickCount: 20,
      cardShareCount: 16,
    });
  });
});

describe('_compute_target_url_placeholder (card_campaign.py:205-212)', () => {
  test('published-model wording only for website.published.mixin models', () => {
    expect(targetUrlPlaceholderKind(true)).toBe('target-record-or-home');
    expect(targetUrlPlaceholderKind(false)).toBe('home');
  });
});

describe('_onchange_model (card_campaign.py:214-223)', () => {
  test('no reset without an origin model or when the model is unchanged', () => {
    expect(
      planModelOnchange({
        originResModel: false,
        resModel: 'res.partner',
        isImageMixin: true,
        contentImage1Path: false,
      }),
    ).toBeNull();
    expect(
      planModelOnchange({
        originResModel: 'res.partner',
        resModel: 'res.partner',
        isImageMixin: true,
        contentImage1Path: false,
      }),
    ).toBeNull();
  });

  test('a changed model resets every path and defaults an image path', () => {
    expect(CARD_MODEL_DEPENDENT_FIELDS).toEqual([
      'content_header_path',
      'content_image1_path',
      'content_image2_path',
      'content_section_path',
      'content_sub_header_path',
      'content_sub_section1_path',
      'content_sub_section2_path',
    ]);
    expect(
      planModelOnchange({
        originResModel: 'res.partner',
        resModel: 'res.users',
        isImageMixin: true,
        contentImage1Path: false,
      }),
    ).toEqual({ resetFields: CARD_MODEL_DEPENDENT_FIELDS, contentImage1Path: 'image_512' });
  });

  test('no image default without image.mixin or with an existing path', () => {
    const base = { originResModel: 'res.partner', resModel: 'res.users' };
    expect(planModelOnchange({ ...base, isImageMixin: false, contentImage1Path: false })).toEqual({
      resetFields: CARD_MODEL_DEPENDENT_FIELDS,
    });
    expect(
      planModelOnchange({ ...base, isImageMixin: true, contentImage1Path: 'image_256' }),
    ).toEqual({ resetFields: CARD_MODEL_DEPENDENT_FIELDS });
    expect(
      planModelOnchange({
        originResModel: 'res.partner',
        resModel: false,
        isImageMixin: true,
        contentImage1Path: false,
      }),
    ).toEqual({ resetFields: CARD_MODEL_DEPENDENT_FIELDS });
  });
});

describe('write model-change guard (card_campaign.py:242-267)', () => {
  test('only a changed model on a campaign with cards is refused', () => {
    const base = {
      oldModel: 'res.partner',
      newModel: 'res.users',
      cardCount: 3,
      campaignDisplayName: 'Spring',
    };
    expect(checkModelChangeWithCards(base)).toBe(
      'Model of campaign Spring may not be changed as it already has cards',
    );
    expect(checkModelChangeWithCards({ ...base, oldModel: 'res.users' })).toBeNull();
    expect(checkModelChangeWithCards({ ...base, cardCount: 0 })).toBeNull();
  });
});

describe('create link tracker values (card_campaign.py:225-240)', () => {
  test('target URL falls back to the base URL', () => {
    expect(
      planCampaignLinkTracker({
        name: 'Spring',
        targetUrl: 'https://shop.example.com/landing',
        baseUrl: 'https://shop.example.com',
        utmSourceId: 7,
        now: '2026-12-24 12:00:00',
      }),
    ).toEqual({
      url: 'https://shop.example.com/landing',
      title: 'Spring',
      sourceId: 7,
      label: 'marketing_card_campaign_Spring_2026-12-24 12:00:00',
    });
    expect(
      planCampaignLinkTracker({
        name: 'Spring',
        targetUrl: false,
        baseUrl: 'https://shop.example.com',
        now: '2026-12-24 12:00:00',
      }).url,
    ).toBe('https://shop.example.com');
  });

  test('a target_url write uses the same fallback', () => {
    expect(cardCampaignTargetUrl('', 'https://shop.example.com')).toBe('https://shop.example.com');
    expect(cardCampaignTargetUrl('https://elsewhere.example', 'https://shop.example.com')).toBe(
      'https://elsewhere.example',
    );
  });
});

describe('small card.campaign helpers', () => {
  test('res_model comes from the preview record when set', () => {
    expect(campaignResModel('res.users', 'res.partner')).toBe('res.users');
    expect(campaignResModel(false, 'res.partner')).toBe('res.partner');
  });

  test('mailing count groups by campaign after the read_group', () => {
    expect(countMailingsByCampaign([1, 2], [1, 1, false, 3, 2])).toEqual(
      new Map([
        [1, 2],
        [2, 1],
      ]),
    );
  });

  test('missing cards are the set difference in first-seen order', () => {
    expect(missingCardResIds([5, 3, 5, 9], [3])).toEqual([5, 9]);
    expect(CARD_RENDER_BATCH_SIZE).toBe(100);
  });

  test('card url wins over the target url', () => {
    expect(cardUrlFromResId('https://cards.example/cards/a/preview', 'https://target')).toBe(
      'https://cards.example/cards/a/preview',
    );
    expect(cardUrlFromResId(false, 'https://target')).toBe('https://target');
    expect(cardUrlFromResId(false, false)).toBe(false);
  });

  test('record url only exists for published records', () => {
    expect(cardRecordUrl(true, 'https://www.example.com/page')).toBe(
      'https://www.example.com/page',
    );
    expect(cardRecordUrl(false, 'https://www.example.com/page')).toBe('');
  });

  test('a template without body cannot render an image', () => {
    expect(canRenderCardImage(false)).toBe(false);
    expect(canRenderCardImage('')).toBe(false);
    expect(canRenderCardImage('<html></html>')).toBe(true);
  });
});
