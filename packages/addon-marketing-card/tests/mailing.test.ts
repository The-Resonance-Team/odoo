// Ports of mailing.mailing card checks and mail.compose.message card URLs.
// Odoo case: tests/test_campaign.py::test_campaign_send_mailing (:55-148) for
// the sync count and language scenarios; the URL rewrites derive from the source.
import { describe, expect, test } from 'bun:test';

import {
  CARD_IMAGE_URL_SOURCE,
  CARD_PREVIEW_URL_SOURCE,
  campaignPreviewBodyArch,
  cardRequiresSyncCount,
  cardsBeforeSendError,
  checkMailingDomain,
  checkMailingLang,
  computeCardLang,
  filterRecipientIds,
  processGenericCardUrlBody,
  shouldDedupeMailEmails,
} from '../index';

const cardPath = (suffix: string) => `https://cards.example/cards/slug/${suffix}`;

describe('generic card URL patterns (mail_compose_message.py:6-7)', () => {
  test('match the preview image and preview link', () => {
    expect(CARD_IMAGE_URL_SOURCE).toBe('src=".*?/web/image/card.campaign/[0-9]+/image_preview"');
    expect(CARD_PREVIEW_URL_SOURCE).toBe('href=".*?/cards/[0-9]+/preview"');
  });
});

describe('_process_generic_card_url_body (mail_compose_message.py:41-61)', () => {
  test('replaces generic image and preview URLs with the card paths', () => {
    const body =
      '<a href="https://base/cards/9/preview"><img src="https://base/web/image/card.campaign/9/image_preview"/></a>';
    expect(processGenericCardUrlBody([{ body, cardPath }])).toEqual([
      '<a href="https://cards.example/cards/slug/preview"><img src="https://cards.example/cards/slug/card.jpg"/></a>',
    ]);
  });

  test('keeps order and passes falsy or unmatched bodies through', () => {
    expect(
      processGenericCardUrlBody([
        { body: false, cardPath },
        { body: '<p>Hello</p>', cardPath },
        { body: '', cardPath },
      ]),
    ).toEqual([false, '<p>Hello</p>', '']);
  });

  test('escapes the card path like Markup.format in an attribute', () => {
    const body = 'src="https://base/web/image/card.campaign/9/image_preview"';
    expect(
      processGenericCardUrlBody([{ body, cardPath: () => 'https://x/cards/a?b=1&c="d"' }]),
    ).toEqual(['src="https://x/cards/a?b=1&amp;c=&#34;d&#34;"']);
  });
});

describe('_onchange_card_campaign_id (mailing_mailing.py:72-77)', () => {
  test('rewrites both generic URLs to the campaign preview endpoints', () => {
    const arch =
      '<a href="/cards/9/preview"><img src="/web/image/card.campaign/9/image_preview"/></a>';
    expect(campaignPreviewBodyArch(arch, 42)).toBe(
      '<a href="/cards/42/preview"><img src="/web/image/card.campaign/42/image_preview"/></a>',
    );
  });
});

describe('_check_mailing_domain (mailing_mailing.py:23-31)', () => {
  test('a card campaign mailing targets the campaign model', () => {
    const base = {
      hasCardCampaign: true,
      mailingModel: 'res.partner',
      campaignResModel: 'res.partner',
      modelDisplayName: 'Contact',
    };
    expect(checkMailingDomain(base)).toBeNull();
    expect(checkMailingDomain({ ...base, mailingModel: 'res.users' })).toBe(
      'Card Campaign Mailing should target model Contact',
    );
    expect(
      checkMailingDomain({ ...base, hasCardCampaign: false, mailingModel: 'res.users' }),
    ).toBeNull();
  });
});

describe('_check_mailing_lang (mailing_mailing.py:33-40)', () => {
  test('names every card mailing without a language', () => {
    expect(
      checkMailingLang([
        { displayName: 'French', hasCardCampaign: true, cardLang: 'fr_FR' },
        { displayName: 'Plain', hasCardCampaign: false, cardLang: false },
      ]),
    ).toBeNull();
    expect(
      checkMailingLang([
        { displayName: 'French', hasCardCampaign: true, cardLang: false },
        { displayName: 'Dutch', hasCardCampaign: true, cardLang: false },
      ]),
    ).toBe('Missing target language for card campaign mailings:\n\t- French\n\t- Dutch');
  });
});

describe('_compute_card_lang (mailing_mailing.py:48-54)', () => {
  test('clears without a campaign and falls back to the env language', () => {
    expect(computeCardLang(false, 'fr_FR', 'en_US')).toBe(false);
    expect(computeCardLang(true, false, 'en_US')).toBe('en_US');
    expect(computeCardLang(true, 'fr_FR', 'en_US')).toBe('fr_FR');
  });
});

describe('_compute_card_requires_sync_count (mailing_mailing.py:56-70)', () => {
  test('is recipients minus up-to-date cards (test_campaign.py:55-148)', () => {
    // 5 recipients, 5 cards updated -> 0; a 5-recipient domain overlapping 4 -> 1
    expect(cardRequiresSyncCount(5, 5)).toBe(0);
    expect(cardRequiresSyncCount(5, 4)).toBe(1);
    // switching to a language with no cards makes all 5 stale again
    expect(cardRequiresSyncCount(5, 0)).toBe(5);
  });
});

describe('send guards (mailing_mailing.py:79-96)', () => {
  test('a stale card mailing cannot be scheduled or sent', () => {
    expect(cardsBeforeSendError(0, 'Spring')).toBeNull();
    expect(cardsBeforeSendError(2, 'Spring')).toBe(
      'You should update all the cards for Spring before scheduling a mailing.',
    );
  });
});

describe('_get_recipients_domain card condition (mailing_mailing.py:110-119)', () => {
  test('keeps only recipients that have a card', () => {
    expect(filterRecipientIds([10, 11, 12, 13], [11, 13, 99])).toEqual([11, 13]);
  });
});

describe('_get_done_emails (mail_compose_message.py:35-39)', () => {
  test('card campaign mails are not deduplicated by email address', () => {
    expect(shouldDedupeMailEmails(true)).toBe(false);
    expect(shouldDedupeMailEmails(false)).toBe(true);
  });
});
