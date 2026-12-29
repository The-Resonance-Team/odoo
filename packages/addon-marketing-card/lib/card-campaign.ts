// Pure ports of card.campaign computes, checks and plans.
// Source: odoo-old/addons/marketing_card/models/card_campaign.py
// Searches, writes, image rendering and window actions stay in the caller.

/** card.campaign field defaults (card_campaign.py:29-94). */
export const CARD_CAMPAIGN_DEFAULTS = Object.freeze({ active: true });

/** English defaults of the translated text fields (card_campaign.py:62-80). */
export const CARD_CAMPAIGN_DEFAULT_TEXTS = Object.freeze({
  contentHeader: 'Card Title',
  contentSection: 'Details',
  requestTitle: 'Help us share the news',
});

export interface CardCampaignDefaultValues {
  readonly active: true;
  readonly userId: number;
  readonly cardTemplateId: number | false;
}

/**
 * `_default_card_template_id` (card_campaign.py:17-18) and the field defaults:
 * the caller searches the first template and resolves the current user.
 */
export function cardCampaignDefaults(
  userId: number,
  firstTemplateId: number | false,
): CardCampaignDefaultValues {
  return { active: true, userId, cardTemplateId: firstTemplateId };
}

/** Models a campaign may target (card_campaign.py:22-25), in source order. */
export const CARD_TARGET_MODELS = Object.freeze([
  'event.booth',
  'event.track',
  'event.registration',
  'event.sponsor',
  'res.partner',
] as const);

export interface ModelSelectionEntry {
  readonly model: string;
  readonly name: string;
}

/**
 * `_get_model_selection` (card_campaign.py:20-27): the hardcoded models kept
 * only when an ir.model record exists for them. The ir.model search order is
 * the caller's; this preserves the given order.
 */
export function cardTargetModelSelection(
  presentModels: Iterable<ModelSelectionEntry>,
): ModelSelectionEntry[] {
  const allowed = new Set<string>(CARD_TARGET_MODELS);
  return [...presentModels].filter((entry) => allowed.has(entry.model));
}

/** `_get_model_dependent_fields` (card_campaign.py:156-161), in source order. */
export const CARD_MODEL_DEPENDENT_FIELDS = Object.freeze([
  'content_header_path',
  'content_image1_path',
  'content_image2_path',
  'content_section_path',
  'content_sub_header_path',
  'content_sub_section1_path',
  'content_sub_section2_path',
] as const);

export interface CardStatsInput {
  readonly campaignId: number;
  readonly resId: number;
  readonly shareStatus: 'shared' | 'visited' | false;
  readonly active: boolean;
}

export interface CardStats {
  cardCount: number;
  cardClickCount: number;
  cardShareCount: number;
}

function emptyCardStats(): CardStats {
  return { cardCount: 0, cardClickCount: 0, cardShareCount: 0 };
}

function shareStatusRank(status: CardStatsInput['shareStatus']): number {
  if (status === 'shared') {
    return 2;
  }
  if (status === 'visited') {
    return 1;
  }
  return 0;
}

/**
 * `_compute_card_stats` (card_campaign.py:96-143): for active cards only, keep
 * one row per res_id with the most advanced share status (shared 2, visited 1,
 * none 0), then count it once. Every row counts in card_count, shared and
 * visited count as clicks, and shared also counts as a share. Like the SQL's
 * `DISTINCT ON (card.res_id)`, the pick is across campaigns; input order
 * breaks ties.
 */
export function computeCardStats(
  campaignIds: Iterable<number>,
  cards: Iterable<CardStatsInput>,
): Map<number, CardStats> {
  const stats = new Map<number, CardStats>();
  for (const campaignId of campaignIds) {
    stats.set(campaignId, emptyCardStats());
  }
  const bestByResId = new Map<number, CardStatsInput>();
  for (const card of cards) {
    if (!card.active || !stats.has(card.campaignId)) {
      continue;
    }
    const current = bestByResId.get(card.resId);
    if (!current || shareStatusRank(card.shareStatus) > shareStatusRank(current.shareStatus)) {
      bestByResId.set(card.resId, card);
    }
  }
  for (const card of bestByResId.values()) {
    const campaign = stats.get(card.campaignId) ?? emptyCardStats();
    campaign.cardCount += 1;
    if (card.shareStatus === 'shared') {
      campaign.cardShareCount += 1;
      campaign.cardClickCount += 1;
    } else if (card.shareStatus === 'visited') {
      campaign.cardClickCount += 1;
    }
    stats.set(card.campaignId, campaign);
  }
  return stats;
}

export type TargetUrlPlaceholderKind = 'target-record-or-home' | 'home';

/**
 * `_compute_target_url_placeholder` (card_campaign.py:205-212): a model that
 * inherits website.published.mixin gets the target-record wording. The
 * translated strings stay in the caller.
 */
export function targetUrlPlaceholderKind(
  isWebsitePublishedModel: boolean,
): TargetUrlPlaceholderKind {
  return isWebsitePublishedModel ? 'target-record-or-home' : 'home';
}

export interface ModelOnchangeInput {
  readonly originResModel: string | false;
  readonly resModel: string | false;
  readonly isImageMixin: boolean;
  readonly contentImage1Path: string | false;
}

export interface ModelOnchangePlan {
  /** All model-dependent path fields reset to false. */
  readonly resetFields: readonly string[];
  /** New default image path, only when the new model has image.mixin. */
  readonly contentImage1Path?: string;
}

/**
 * `_onchange_model` (card_campaign.py:214-223): only a change away from an
 * existing origin model resets the path fields; an image.mixin model with no
 * image path gets the `image_512` layout default.
 */
export function planModelOnchange(input: ModelOnchangeInput): ModelOnchangePlan | null {
  if (!input.originResModel || input.resModel === input.originResModel) {
    return null;
  }
  const plan: ModelOnchangePlan = { resetFields: CARD_MODEL_DEPENDENT_FIELDS };
  if (input.resModel && input.isImageMixin && !input.contentImage1Path) {
    return { ...plan, contentImage1Path: 'image_512' };
  }
  return plan;
}

export interface ModelChangeCheckInput {
  readonly oldModel: string | false;
  readonly newModel: string | false;
  readonly cardCount: number;
  readonly campaignDisplayName: string;
}

/**
 * `write` model-change guard (card_campaign.py:242-267): a campaign that
 * already has cards may not change its target model. Returns Odoo's English
 * ValidationError message, or null.
 */
export function checkModelChangeWithCards(input: ModelChangeCheckInput): string | null {
  if (input.oldModel === input.newModel || !input.cardCount) {
    return null;
  }
  return `Model of campaign ${input.campaignDisplayName} may not be changed as it already has cards`;
}

export interface CampaignLinkTrackerInput {
  readonly name: string;
  readonly targetUrl?: string | false;
  readonly baseUrl: string;
  readonly utmSourceId?: number | null;
  /** `fields.Datetime.now()` as Odoo prints it. */
  readonly now: string;
}

export interface CampaignLinkTrackerValues {
  readonly url: string;
  readonly title: string;
  readonly sourceId: number | null;
  readonly label: string;
}

/**
 * `card.campaign.create` link tracker values (card_campaign.py:225-240): the
 * target URL falls back to the base URL, the title is the campaign name and
 * the label embeds the name and the current datetime.
 */
export function planCampaignLinkTracker(
  input: CampaignLinkTrackerInput,
): CampaignLinkTrackerValues {
  return {
    url: input.targetUrl || input.baseUrl,
    title: input.name,
    sourceId: input.utmSourceId ?? null,
    label: `marketing_card_campaign_${input.name}_${input.now}`,
  };
}

/** Target URL used for the link tracker on create and on target_url writes. */
export function cardCampaignTargetUrl(
  targetUrl: string | false | undefined,
  baseUrl: string,
): string {
  return targetUrl || baseUrl;
}

/** `_compute_res_model` (card_campaign.py:199-203): the preview model wins. */
export function campaignResModel(
  previewModel: string | false,
  currentResModel: string | false,
): string | false {
  return previewModel || currentResModel;
}

/** `_compute_mailing_count` (card_campaign.py:190-197) after the read_group. */
export function countMailingsByCampaign(
  campaignIds: Iterable<number>,
  mailingCampaignIds: Iterable<number | false>,
): Map<number, number> {
  const counts = new Map<number, number>();
  for (const campaignId of campaignIds) {
    counts.set(campaignId, 0);
  }
  for (const campaignId of mailingCampaignIds) {
    if (campaignId === false || !counts.has(campaignId)) {
      continue;
    }
    counts.set(campaignId, (counts.get(campaignId) ?? 0) + 1);
  }
  return counts;
}

/** Cards are rendered in batches of 100 (card_campaign.py:456). */
export const CARD_RENDER_BATCH_SIZE = 100;

/**
 * `_update_cards` creation set (card_campaign.py:446-453):
 * `set(res_ids) - set(cards.mapped('res_id'))`, in first-seen order.
 */
export function missingCardResIds(
  resIds: Iterable<number>,
  existingResIds: Iterable<number>,
): number[] {
  const existing = new Set(existingResIds);
  return [...new Set(resIds)].filter((resId) => !existing.has(resId));
}

/** `_get_url_from_res_id` (card_campaign.py:476-478): card path or target URL. */
export function cardUrlFromResId(
  cardPath: string | false,
  targetUrl: string | false,
): string | false {
  return cardPath || targetUrl;
}

/** `_get_record_url` (card_campaign.py:396-403): only published records have one. */
export function cardRecordUrl(isPublished: boolean, absoluteUrl: string): string {
  return isPublished ? absoluteUrl : '';
}

/** `_get_image_bin` first guard (card_campaign.py:409-411). */
export function canRenderCardImage(templateBody: string | false): boolean {
  return Boolean(templateBody);
}
