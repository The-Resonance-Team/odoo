// Ports of card.card defaults, constraints and URL helpers (card_card.py).
// Odoo has no pure test for these; cases derive from the source.
import { describe, expect, test } from 'bun:test';

import {
  CARD_CARD_DEFAULTS,
  CARD_IMAGE_CLEANUP_INTERVAL_DEFAULT_DAYS,
  CARD_IMAGE_CLEANUP_INTERVAL_PARAM,
  CARD_UNIQUE_KEY_FIELDS,
  CARD_UNIQUE_KEY_MESSAGE,
  SHARE_STATUS_SELECTION,
  cardGcCutoff,
  cardIdentity,
  cardImagePath,
  cardPath,
  cardRedirectPath,
  planDisplayNameCompute,
  previewCardLang,
} from '../index';

describe('card.card fields and constraint (card_card.py:15-30)', () => {
  test('defaults are active and requires_sync', () => {
    expect(CARD_CARD_DEFAULTS).toEqual({ active: true, requiresSync: true });
  });

  test('share_status selection is shared then visited', () => {
    expect(SHARE_STATUS_SELECTION).toEqual([
      ['shared', 'Shared'],
      ['visited', 'Visited'],
    ]);
  });

  test('the unique constraint names campaign, language and record', () => {
    expect(CARD_UNIQUE_KEY_FIELDS).toEqual(['campaign_id', 'lang', 'res_id']);
    expect(CARD_UNIQUE_KEY_MESSAGE).toBe(
      'Each record should be unique for a campaign and language',
    );
  });

  test('cardIdentity separates the same record by campaign and language', () => {
    const fr = cardIdentity({ campaignId: 1, lang: 'fr_FR', resId: 7 });
    expect(cardIdentity({ campaignId: 1, lang: 'fr_FR', resId: 7 })).toBe(fr);
    expect(cardIdentity({ campaignId: 1, lang: 'nl_NL', resId: 7 })).not.toBe(fr);
    expect(cardIdentity({ campaignId: 2, lang: 'fr_FR', resId: 7 })).not.toBe(fr);
  });
});

describe('_gc_card (card_card.py:48-54)', () => {
  const now = new Date('2026-12-24T12:00:00Z');

  test('the default interval is 60 days on a named config parameter', () => {
    expect(CARD_IMAGE_CLEANUP_INTERVAL_DEFAULT_DAYS).toBe(60);
    expect(CARD_IMAGE_CLEANUP_INTERVAL_PARAM).toBe(
      'marketing_card.card_image_cleanup_interval_days',
    );
  });

  test('the cutoff is now minus the interval', () => {
    expect(cardGcCutoff(now, 60)).toEqual(new Date('2026-10-25T12:00:00Z'));
  });

  test('a falsy interval disables cleanup', () => {
    expect(cardGcCutoff(now, 0)).toBeNull();
  });
});

describe('card URLs (card_card.py:56-66)', () => {
  test('paths are base_url/cards/slug/suffix', () => {
    expect(cardPath('https://cards.example.com', 'ab12', 'preview')).toBe(
      'https://cards.example.com/cards/ab12/preview',
    );
    expect(cardImagePath('https://cards.example.com', 'ab12')).toBe(
      'https://cards.example.com/cards/ab12/card.jpg',
    );
    expect(cardRedirectPath('https://cards.example.com', 'ab12')).toBe(
      'https://cards.example.com/cards/ab12/redirect',
    );
  });
});

describe('_compute_display_name (card_card.py:32-40)', () => {
  test('groups by model and empties cards without model or res_id', () => {
    expect(
      planDisplayNameCompute([
        { id: 1, resModel: 'res.partner', resId: 10 },
        { id: 2, resModel: false, resId: 11 },
        { id: 3, resModel: 'res.partner', resId: 12 },
        { id: 4, resModel: 'event.track', resId: 13 },
        { id: 5, resModel: 'res.partner', resId: false },
      ]),
    ).toEqual({
      groups: [
        { model: 'res.partner', resIds: [10, 12] },
        { model: 'event.track', resIds: [13] },
      ],
      emptyIds: [2, 5],
    });
  });
});

describe('preview card language (card_campaign.py:335)', () => {
  test('env language, then user language, then en_US', () => {
    expect(previewCardLang('fr_FR', 'nl_NL')).toBe('fr_FR');
    expect(previewCardLang(false, 'nl_NL')).toBe('nl_NL');
    expect(previewCardLang(false, false)).toBe('en_US');
  });
});
