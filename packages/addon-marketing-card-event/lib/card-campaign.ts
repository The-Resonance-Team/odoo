// Pure ports of Odoo 20 marketing_card_event's card.campaign extensions.
// Source: odoo-old/addons/marketing_card_event/models/card_campaign.py
//   _get_allowed_event_model_names  :18-22
//   _compute_target_url_placeholder :10-17 (override)
//   _get_record_url                 :29-36
// The ORM, model selection queries, website.published.mixin checks and
// record access stay with the caller.

/**
 * `_get_allowed_event_model_names` (card_campaign.py:18-22): the model names
 * from the campaign's model selection that start with `event.`. Accepts the
 * selection as Odoo returns it (`[model, name]` tuples) or a plain list of
 * model names.
 */
export function getAllowedEventModelNames(
  selection: readonly unknown[],
): readonly string[] {
  const result: string[] = [];
  for (const item of selection) {
    let modelName: unknown = item;
    if (Array.isArray(item)) {
      modelName = item.length > 0 ? item[0] : null;
    } else if (item !== null && typeof item === 'object') {
      const record = item as { model?: unknown; modelName?: unknown; model_name?: unknown };
      modelName = record.model ?? record.modelName ?? record.model_name ?? null;
    }
    if (typeof modelName === 'string' && modelName.startsWith('event.')) {
      result.push(modelName);
    }
  }
  return result;
}

export interface TargetUrlPlaceholderInput {
  readonly resModel?: string | null;
  readonly res_model?: string | null;
  readonly model?: string | null;
  readonly modelName?: string | null;
  readonly hasEventIdField?: boolean;
  readonly has_event_id?: boolean;
  readonly hasEventId?: boolean;
  readonly allowedEventModelNames?: readonly string[];
  readonly allowed_event_model_names?: readonly string[];
  readonly allowedModels?: readonly string[];
  readonly allowed_models?: readonly string[];
  readonly isAllowedEventModel?: boolean;
  readonly is_allowed_event_model?: boolean;
  readonly isPublishedMixin?: boolean;
  readonly is_published_mixin?: boolean;
  readonly isWebsitePublishedMixin?: boolean;
  readonly is_website_published_mixin?: boolean;
}

/**
 * `_compute_target_url_placeholder` (card_campaign.py:10-17, overriding the
 * base marketing_card compute): when the model is an allowed event model that
 * carries an `event_id` field, the placeholder points at the event page;
 * otherwise the base placeholder (home page, or the published record) applies.
 */
export function computeTargetUrlPlaceholder(input: TargetUrlPlaceholderInput): string {
  const resModel =
    input.resModel ?? input.res_model ?? input.model ?? input.modelName ?? null;
  const hasEventIdField =
    input.hasEventIdField ?? input.has_event_id ?? input.hasEventId ?? false;
  const isPublishedMixin =
    input.isPublishedMixin ??
    input.is_published_mixin ??
    input.isWebsitePublishedMixin ??
    input.is_website_published_mixin ??
    false;

  let isAllowedEventModel =
    input.isAllowedEventModel ?? input.is_allowed_event_model ?? false;
  const allowed =
    input.allowedEventModelNames ??
    input.allowed_event_model_names ??
    input.allowedModels ??
    input.allowed_models;
  if (Array.isArray(allowed) && typeof resModel === 'string') {
    isAllowedEventModel = allowed.includes(resModel);
  }

  if (resModel && hasEventIdField && isAllowedEventModel) {
    return isPublishedMixin
      ? 'Target record (if published) or Event page'
      : 'Event page';
  }
  return isPublishedMixin
    ? 'Target record (if published) or Home page'
    : 'Home page';
}

export interface RecordUrlInput {
  readonly recordUrl?: string | null;
  readonly record_url?: string | null;
  readonly superRecordUrl?: string | null;
  readonly hasEventId?: boolean;
  readonly has_event_id?: boolean;
  readonly recordModel?: string | null;
  readonly record_model?: string | null;
  readonly model?: string | null;
  readonly modelName?: string | null;
  readonly allowedEventModelNames?: readonly string[];
  readonly allowed_event_model_names?: readonly string[];
  readonly allowedModels?: readonly string[];
  readonly allowed_models?: readonly string[];
  readonly eventShareUrl?: string | null;
  readonly event_share_url?: string | null;
}

/**
 * `_get_record_url` (card_campaign.py:29-36): falls back to the related
 * event's share URL when the record itself has no URL and is one of the
 * allowed event models carrying an `event_id`.
 */
function getRecordUrlImpl(input: RecordUrlInput): string {
  const recordUrl =
    input.recordUrl ?? input.record_url ?? input.superRecordUrl ?? null;
  const hasEventId = input.hasEventId ?? input.has_event_id ?? false;
  const recordModel =
    input.recordModel ?? input.record_model ?? input.model ?? input.modelName ?? '';
  const allowed =
    input.allowedEventModelNames ??
    input.allowed_event_model_names ??
    input.allowedModels ??
    input.allowed_models ??
    [];
  const eventShareUrl = input.eventShareUrl ?? input.event_share_url ?? null;

  const baseUrl = recordUrl ?? '';
  if (baseUrl) {
    return baseUrl;
  }
  if (
    hasEventId &&
    Array.isArray(allowed) &&
    allowed.includes(recordModel) &&
    typeof eventShareUrl === 'string' &&
    eventShareUrl
  ) {
    return eventShareUrl;
  }
  return baseUrl;
}

// Allow positional calls: getRecordUrl(recordUrl, hasEventId, recordModel, allowed, eventShareUrl)
export function getRecordUrlPositional(...args: unknown[]): string {
  if (args.length >= 2 && (typeof args[0] === 'string' || args[0] === null)) {
    return getRecordUrl({
      recordUrl: args[0] as string | null,
      hasEventId: args[1] as boolean,
      recordModel: args[2] as string,
      allowedEventModelNames: args[3] as readonly string[],
      eventShareUrl: args[4] as string | null,
    });
  }
  return getRecordUrl((args[0] ?? {}) as RecordUrlInput);
}


export function getRecordUrl(...args: unknown[]): string {
  if (args.length >= 2 && (typeof args[0] === 'string' || args[0] === null)) {
    return getRecordUrlImpl({
      recordUrl: args[0] as string | null,
      hasEventId: args[1] as boolean,
      recordModel: args[2] as string,
      allowedEventModelNames: args[3] as readonly string[],
      eventShareUrl: args[4] as string | null,
    });
  }
  return getRecordUrlImpl((args[0] ?? {}) as RecordUrlInput);
}
