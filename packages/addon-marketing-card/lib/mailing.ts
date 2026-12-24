// Pure ports of mailing.mailing checks and mail.compose.message card URLs.
// Sources: odoo-old/addons/marketing_card/models/mailing_mailing.py
//          odoo-old/addons/marketing_card/wizards/mail_compose_message.py
// Searches, writes, scheduling and the mail send stay in the caller.

/** Generic card preview image URL (mail_compose_message.py:6). */
export const CARD_IMAGE_URL_SOURCE = 'src=".*?/web/image/card.campaign/[0-9]+/image_preview"';

/** Generic card preview link URL (mail_compose_message.py:7). */
export const CARD_PREVIEW_URL_SOURCE = 'href=".*?/cards/[0-9]+/preview"';

/** MarkupSafe's escape set: & > < ' " (wizard:52-56 builds Markup attributes). */
function escapeHtml(value: string): string {
  return value.replace(/[&<>'"]/g, (character) => {
    switch (character) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case "'":
        return '&#39;';
      default:
        return '&#34;';
    }
  });
}

function replaceAllMatches(
  body: string,
  source: string,
  replacement: (match: string) => string,
): string {
  return body.replace(new RegExp(source, 'g'), replacement);
}

export interface CardBodyEntry {
  readonly body: string | false;
  /** `card._get_path(suffix)`. */
  readonly cardPath: (suffix: string) => string;
}

/**
 * `_process_generic_card_url_body` (mail_compose_message.py:41-61): replace the
 * generic card image and preview URLs with the specific card's paths, in the
 * order received. Card creation is the caller's.
 */
export function processGenericCardUrlBody(entries: Iterable<CardBodyEntry>): (string | false)[] {
  const bodies: (string | false)[] = [];
  for (const { body, cardPath } of entries) {
    if (!body) {
      bodies.push(body);
      continue;
    }
    let processed = replaceAllMatches(
      body,
      CARD_IMAGE_URL_SOURCE,
      () => `src="${escapeHtml(cardPath('card.jpg'))}"`,
    );
    processed = replaceAllMatches(
      processed,
      CARD_PREVIEW_URL_SOURCE,
      () => `href="${escapeHtml(cardPath('preview'))}"`,
    );
    bodies.push(processed);
  }
  return bodies;
}

/**
 * `_onchange_card_campaign_id` (mailing_mailing.py:72-77): rewrite the body
 * arch's generic card URLs to the selected campaign's preview endpoints.
 */
export function campaignPreviewBodyArch(bodyArch: string, campaignId: number): string {
  const withImage = replaceAllMatches(
    bodyArch,
    CARD_IMAGE_URL_SOURCE,
    () => `src="/web/image/card.campaign/${campaignId}/image_preview"`,
  );
  return replaceAllMatches(
    withImage,
    CARD_PREVIEW_URL_SOURCE,
    () => `href="/cards/${campaignId}/preview"`,
  );
}

export interface MailingDomainInput {
  readonly hasCardCampaign: boolean;
  readonly mailingModel: string | false;
  readonly campaignResModel: string | false;
  readonly modelDisplayName: string;
}

/**
 * `_check_mailing_domain` (mailing_mailing.py:23-31): a card campaign mailing
 * must target the campaign's model. Returns Odoo's English ValidationError
 * message, or null.
 */
export function checkMailingDomain(input: MailingDomainInput): string | null {
  if (!input.hasCardCampaign || input.mailingModel === input.campaignResModel) {
    return null;
  }
  return `Card Campaign Mailing should target model ${input.modelDisplayName}`;
}

export interface CardMailingLang {
  readonly displayName: string;
  readonly hasCardCampaign: boolean;
  readonly cardLang: string | false;
}

/**
 * `_check_mailing_lang` (mailing_mailing.py:33-40): every card campaign
 * mailing needs a language. Returns Odoo's English message, or null.
 */
export function checkMailingLang(mailings: Iterable<CardMailingLang>): string | null {
  const missing = [...mailings]
    .filter((mailing) => mailing.hasCardCampaign && !mailing.cardLang)
    .map((mailing) => mailing.displayName);
  if (!missing.length) {
    return null;
  }
  return `Missing target language for card campaign mailings:\n\t- ${missing.join('\n\t- ')}`;
}

/**
 * `_compute_card_lang` (mailing_mailing.py:48-54): no campaign clears the
 * language, otherwise an unset language falls back to the current env one.
 */
export function computeCardLang(
  hasCardCampaign: boolean,
  currentLang: string | false,
  envLang: string,
): string | false {
  if (!hasCardCampaign) {
    return false;
  }
  return currentLang || envLang;
}

/**
 * `_compute_card_requires_sync_count` (mailing_mailing.py:56-70): recipients
 * minus the up-to-date cards for the campaign and language. The caller
 * resolves the recipients and the matching cards.
 */
export function cardRequiresSyncCount(recipientCount: number, upToDateCardCount: number): number {
  return recipientCount - upToDateCardCount;
}

/**
 * `action_put_in_queue` and `action_send_mail` guards
 * (mailing_mailing.py:79-96): a draft with stale cards cannot be scheduled.
 * Returns Odoo's English UserError message, or null.
 */
export function cardsBeforeSendError(
  requiresSyncCount: number,
  mailingDisplayName: string,
): string | null {
  if (!requiresSyncCount) {
    return null;
  }
  return `You should update all the cards for ${mailingDisplayName} before scheduling a mailing.`;
}

/**
 * `_get_recipients_domain` card condition (mailing_mailing.py:110-119): keep
 * the recipients that have a card in the mailing's language.
 */
export function filterRecipientIds(
  recipientIds: Iterable<number>,
  cardResIds: Iterable<number>,
): number[] {
  const allowed = new Set(cardResIds);
  return [...recipientIds].filter((recipientId) => allowed.has(recipientId));
}

/**
 * `_get_done_emails` (mail_compose_message.py:35-39): with a card campaign
 * every target gets a different card, so mails are not deduplicated by email.
 */
export function shouldDedupeMailEmails(hasCardCampaign: boolean): boolean {
  return !hasCardCampaign;
}
