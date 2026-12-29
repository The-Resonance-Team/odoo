import { Domain, getMailingDomainEventId, transformMailingDomain } from './mailing';

export interface MailingDomainInput {
  readonly isCardEventMailing?: boolean;
  readonly is_card_event_mailing?: boolean;
  readonly cardEventMailing?: boolean;
  readonly card_event_mailing?: boolean;
  readonly resModel?: string | null;
  readonly res_model?: string | null;
  readonly cardCampaignResModel?: string | null;
  readonly card_campaign_res_model?: string | null;
  readonly cardCampaign?: {
    resModel?: string | null;
    res_model?: string | null;
    previewRecord?: {
      eventId?: number | bigint | null;
      event_id?: { id?: number | bigint | null } | number | bigint | null;
    } | null;
    preview_record_ref?: {
      event_id?: { id?: number | bigint | null } | number | bigint | null;
    } | null;
  } | null;
  readonly card_campaign?: {
    res_model?: string | null;
    preview_record_ref?: {
      event_id?: { id?: number | bigint | null } | number | bigint | null;
    } | null;
  } | null;
  readonly allowedEventModelNames?: readonly string[];
  readonly allowed_event_model_names?: readonly string[];
  readonly allowedModels?: readonly string[];
  readonly allowed_models?: readonly string[];
  readonly previousDomain?: Domain;
  readonly previousMailingDomain?: Domain;
  readonly previous_domain?: Domain;
  readonly previous_mailing_domain?: Domain;
  readonly oldDomain?: Domain;
  readonly baseDomain?: Domain;
  readonly baseMailingDomain?: Domain;
  readonly mailingDomain?: Domain;
  readonly domain?: Domain;
  readonly superDomain?: Domain;
  readonly superMailingDomain?: Domain;
  readonly defaultDomain?: Domain;
  readonly default_domain?: Domain;
  readonly previewRecordEventId?: number | bigint | null;
  readonly previewEventId?: number | bigint | null;
  readonly preview_event_id?: number | bigint | null;
  readonly eventIdFromPreview?: number | bigint | null;
  readonly previewRecord?: {
    eventId?: number | bigint | null;
    event_id?: { id?: number | bigint | null } | number | bigint | null;
  } | null;
  readonly preview_record?: {
    event_id?: { id?: number | bigint | null } | number | bigint | null;
  } | null;
  readonly preview_record_ref?: {
    event_id?: { id?: number | bigint | null } | number | bigint | null;
  } | null;
}

function extractPreviewEventId(input: MailingDomainInput): number | bigint | null {
  const candidates = [
    input.previewRecordEventId,
    input.previewEventId,
    input.preview_event_id,
    input.eventIdFromPreview,
    input.previewRecord?.eventId,
    typeof input.previewRecord?.event_id === 'object' && input.previewRecord?.event_id !== null
      ? (input.previewRecord.event_id as { id?: number | bigint | null }).id
      : input.previewRecord?.event_id,
    typeof input.preview_record?.event_id === 'object' && input.preview_record?.event_id !== null
      ? (input.preview_record.event_id as { id?: number | bigint | null }).id
      : input.preview_record?.event_id,
    typeof input.preview_record_ref?.event_id === 'object' &&
    input.preview_record_ref?.event_id !== null
      ? (input.preview_record_ref.event_id as { id?: number | bigint | null }).id
      : input.preview_record_ref?.event_id,
    typeof input.cardCampaign?.previewRecord?.event_id === 'object' &&
    input.cardCampaign?.previewRecord?.event_id !== null
      ? (input.cardCampaign.previewRecord.event_id as { id?: number | bigint | null }).id
      : input.cardCampaign?.previewRecord?.event_id,
    typeof input.card_campaign?.preview_record_ref?.event_id === 'object' &&
    input.card_campaign?.preview_record_ref?.event_id !== null
      ? (input.card_campaign.preview_record_ref.event_id as { id?: number | bigint | null }).id
      : input.card_campaign?.preview_record_ref?.event_id,
  ];
  for (const c of candidates) {
    if (typeof c === 'number' || typeof c === 'bigint') return c;
  }
  return null;
}

function resolveIsCardEventMailing(input: MailingDomainInput): boolean {
  const explicit =
    input.isCardEventMailing ??
    input.is_card_event_mailing ??
    input.cardEventMailing ??
    input.card_event_mailing;
  if (typeof explicit === 'boolean') return explicit;

  const resModel =
    input.resModel ??
    input.res_model ??
    input.cardCampaignResModel ??
    input.card_campaign_res_model ??
    input.cardCampaign?.resModel ??
    input.cardCampaign?.res_model ??
    input.card_campaign?.res_model ??
    null;
  const allowed =
    input.allowedEventModelNames ??
    input.allowed_event_model_names ??
    input.allowedModels ??
    input.allowed_models ??
    [];
  if (typeof resModel === 'string' && Array.isArray(allowed) && allowed.length > 0) {
    return allowed.includes(resModel);
  }
  if (typeof resModel === 'string' && resModel.startsWith('event.')) {
    return true;
  }
  return true;
}

/**
 * `_compute_mailing_domain` (mailing_mailing.py:12-44): ports the event-specific
 * branch. The caller supplies the domain before `super()` (for event-id
 * extraction) and the domain after `super()` (the rebuilt base domain).
 */
export function computeMailingDomain(...args: unknown[]): Domain {
  // Positional: computeMailingDomain(previousDomain, baseDomain, eventId?, previewEventId?)
  if (Array.isArray(args[0]) && Array.isArray(args[1])) {
    const previous = args[0] as Domain;
    const base = args[1] as Domain;
    const previousEventId = getMailingDomainEventId(previous);
    const fallback = (args[3] as number | bigint | null) ?? null;
    const eventId = (args[2] as number | bigint | null) ?? previousEventId ?? fallback;
    const isCard = args[4] !== false;
    if (!isCard || eventId === null || eventId === undefined) {
      return [...base];
    }
    return transformMailingDomain(base, eventId as number | bigint);
  }

  // Positional: computeMailingDomain(baseDomain, eventId)
  if (
    Array.isArray(args[0]) &&
    (typeof args[1] === 'number' || typeof args[1] === 'bigint' || args[1] === null)
  ) {
    const base = args[0] as Domain;
    const eventId = args[1] as number | bigint | null;
    if (eventId === null || eventId === undefined) {
      return [...base];
    }
    return transformMailingDomain(base, eventId as number | bigint);
  }

  const input = (args[0] ?? {}) as MailingDomainInput;
  const previous =
    input.previousDomain ??
    input.previousMailingDomain ??
    input.previous_domain ??
    input.previous_mailing_domain ??
    input.oldDomain ??
    ([] as unknown as Domain);
  const base =
    input.baseDomain ??
    input.baseMailingDomain ??
    input.mailingDomain ??
    input.domain ??
    input.superDomain ??
    input.superMailingDomain ??
    input.defaultDomain ??
    input.default_domain ??
    ([] as unknown as Domain);

  const isCard = resolveIsCardEventMailing(input);
  const previousEventId = getMailingDomainEventId(previous as Domain);
  const fallback = extractPreviewEventId(input);
  const eventId = previousEventId ?? fallback;

  if (!isCard || eventId === null || eventId === undefined) {
    return Array.isArray(base) ? [...base] : [];
  }
  return transformMailingDomain(base as Domain, eventId as number | bigint);
}
