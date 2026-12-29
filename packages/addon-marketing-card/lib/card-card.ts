// Pure ports of card.card defaults, constraints and URL helpers.
// Source: odoo-old/addons/marketing_card/models/card_card.py
// Searches, writes, the config parameter read and the unlink stay in the caller.

/** `card.card` field defaults (card_card.py:15-21). */
export const CARD_CARD_DEFAULTS = Object.freeze({ active: true, requiresSync: true });

/** `share_status` selection (card_card.py:22-25), in source order. */
export const SHARE_STATUS_SELECTION = Object.freeze([
  ['shared', 'Shared'],
  ['visited', 'Visited'],
] as const);

export type ShareStatus = (typeof SHARE_STATUS_SELECTION)[number][0];
export type CardShareStatus = ShareStatus | false;

/** The `unique(campaign_id, lang, res_id)` constraint (card_card.py:27-30). */
export const CARD_UNIQUE_KEY_FIELDS = Object.freeze(['campaign_id', 'lang', 'res_id'] as const);
export const CARD_UNIQUE_KEY_MESSAGE = 'Each record should be unique for a campaign and language';

export interface CardIdentity {
  readonly campaignId: number;
  readonly lang: string;
  readonly resId: number;
}

/** Stable key for the (campaign, language, record) constraint. */
export function cardIdentity(card: CardIdentity): string {
  return `${card.campaignId}\u0000${card.lang}\u0000${card.resId}`;
}

export const CARD_IMAGE_CLEANUP_INTERVAL_PARAM = 'marketing_card.card_image_cleanup_interval_days';
export const CARD_IMAGE_CLEANUP_INTERVAL_DEFAULT_DAYS = 60;
const MS_PER_DAY = 86_400_000;

/**
 * `_gc_card` cutoff (card_card.py:48-54): cards written at or before the
 * cutoff are removed, and a falsy interval disables cleanup.
 */
export function cardGcCutoff(now: Date, intervalDays: number): Date | null {
  if (!intervalDays) {
    return null;
  }
  return new Date(now.getTime() - intervalDays * MS_PER_DAY);
}

/** `_get_path` (card_card.py:62-66): `{base_url}/cards/{slug}/{suffix}`. */
export function cardPath(baseUrl: string, slug: string, suffix: string): string {
  return `${baseUrl}/cards/${slug}/${suffix}`;
}

/** `_get_card_url` (card_card.py:56-57). */
export function cardImagePath(baseUrl: string, slug: string): string {
  return cardPath(baseUrl, slug, 'card.jpg');
}

/** `_get_redirect_url` (card_card.py:59-60). */
export function cardRedirectPath(baseUrl: string, slug: string): string {
  return cardPath(baseUrl, slug, 'redirect');
}

export interface CardDisplayNameInput {
  readonly id: number;
  readonly resModel: string | false;
  readonly resId: number | false;
}

export interface CardDisplayNameGroup {
  readonly model: string;
  readonly resIds: readonly number[];
}

export interface CardDisplayNamePlan {
  /** Model groups whose res_ids are fetched in one `display_name` read. */
  readonly groups: readonly CardDisplayNameGroup[];
  /** Cards whose display name is the empty string. */
  readonly emptyIds: readonly number[];
}

/**
 * `_compute_display_name` (card_card.py:32-40): a card without a model has an
 * empty name, and the others are grouped by model. A card without a res_id
 * browses the empty record, whose display name is empty.
 */
export function planDisplayNameCompute(cards: Iterable<CardDisplayNameInput>): CardDisplayNamePlan {
  const groups = new Map<string, number[]>();
  const emptyIds: number[] = [];
  for (const card of cards) {
    if (!card.resModel || !card.resId) {
      emptyIds.push(card.id);
      continue;
    }
    const resIds = groups.get(card.resModel) ?? [];
    resIds.push(card.resId);
    groups.set(card.resModel, resIds);
  }
  return {
    groups: [...groups].map(([model, resIds]) => ({ model, resIds })),
    emptyIds,
  };
}

/** `_fetch_or_create_preview_card` language fallback (card_campaign.py:335). */
export function previewCardLang(envLang: string | false, userLang: string | false): string {
  return envLang || userLang || 'en_US';
}
