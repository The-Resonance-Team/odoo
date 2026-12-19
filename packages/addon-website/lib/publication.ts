// Publishing decisions of the Odoo 20 `website` addon
// (addons/website/models/mixins.py website.published.mixin and
// website_page_properties.py).

/** Publication is opt-in (mixins.py:483-484 `_default_is_published`). */
export function defaultIsPublished(): boolean {
  return false;
}

/** The publish button flips the value and clears the schedule (mixins.py:599-604). */
export function websitePublishButtonValue(current: boolean): boolean {
  return !current;
}

/**
 * `website_published` on the current website (mixins.py:816-822
 * `_compute_website_published`): published and either generic or on this
 * website; without a current website, published anywhere.
 */
export function computeWebsitePublished(input: {
  isPublished: boolean;
  recordWebsiteId: number | null;
  currentWebsiteId: number | null;
}): boolean {
  if (input.currentWebsiteId) {
    return (
      input.isPublished &&
      (!input.recordWebsiteId || input.recordWebsiteId === input.currentWebsiteId)
    );
  }
  return input.isPublished;
}

/**
 * The search on `website_published` (mixins.py:828-839): only the 'in [True]'
 * case is supported, restricted to the current website domain when there is
 * one.
 */
export function searchWebsitePublishedDomain(input: {
  operator: string;
  value: readonly unknown[];
  currentWebsiteId: number | null;
}): { isPublished: true; websiteIds: number[] | null } | { unsupported: true } {
  if (input.operator !== 'in' || input.value.length !== 1 || input.value[0] !== true) {
    return { unsupported: true };
  }
  return {
    isPublished: true,
    websiteIds: input.currentWebsiteId ? [input.currentWebsiteId] : null,
  };
}

/** Writing a published value requires publish rights (mixins.py:629-641). */
export function checkPublishWrite(input: {
  vals: Record<string, unknown>;
  canPublish: boolean;
}): 'access-denied' | null {
  const touchesPublish = 'is_published' in input.vals || 'website_published' in input.vals;
  return touchesPublish && !input.canPublish ? 'access-denied' : null;
}

/**
 * The values adjusted by the published mixin write (mixins.py:629-664):
 * publishing clears the schedule, archiving unpublishes, scheduling unpublishes.
 */
export function planPublishWrite(vals: Record<string, unknown>): Record<string, unknown> {
  const planned = { ...vals };
  if (planned.is_published || planned.website_published) {
    planned.publish_on = false;
  }
  if ('active' in planned && planned.active === false) {
    planned.is_published = false;
    planned.publish_on = false;
  }
  if (planned.publish_on && !('is_published' in planned)) {
    planned.is_published = false;
  }
  return planned;
}

/**
 * The values adjusted on create (mixins.py:609-628): a scheduled record starts
 * unpublished, and an archived published record is unpublished.
 */
export function planPublishCreate(input: {
  isPublished: boolean;
  canPublish: boolean;
  hasActiveField: boolean;
  active: boolean;
  publishOn: unknown;
}): { error?: 'access-denied'; isPublished: boolean; scheduleNeeded: boolean } {
  if (input.isPublished && !input.canPublish) {
    return { error: 'access-denied', isPublished: input.isPublished, scheduleNeeded: false };
  }
  let isPublished = input.isPublished;
  if (input.hasActiveField && !input.active && isPublished) {
    isPublished = false;
  }
  let scheduleNeeded = false;
  if (input.publishOn) {
    if (isPublished) {
      isPublished = false;
    }
    scheduleNeeded = true;
  }
  return { isPublished, scheduleNeeded };
}

/** A record just published without a publication date must be finalized (mixins.py:676-690). */
export function shouldFinalizePublication(input: {
  isPublished: boolean;
  publishedDate: Date | string | null;
}): boolean {
  return input.isPublished && !input.publishedDate;
}

/** The finalization write (mixins.py:775-779): stamp the date and clear the schedule. */
export function finalizePublicationWrite(now: Date): { published_date: Date; publish_on: false } {
  return { published_date: now, publish_on: false };
}

/**
 * The published state shown in the page properties (website_page_properties.py:150-174):
 * views use their visibility, other targets their own field.
 */
export function computeIsPublishedProperties(input: {
  targetIsView: boolean;
  viewPublished: boolean;
  targetHasIsPublished: boolean;
  targetIsPublished: boolean;
}): boolean {
  if (input.targetIsView) {
    return input.viewPublished;
  }
  return input.targetHasIsPublished ? input.targetIsPublished : false;
}

/**
 * The publish capability shown in the page properties
 * (website_page_properties.py:132-149): always false for views, the target's
 * own value otherwise.
 */
export function computeCanPublishProperties(input: {
  targetIsView: boolean;
  targetHasCanPublish: boolean;
  targetCanPublish: boolean;
}): boolean {
  if (input.targetIsView) {
    return false;
  }
  return input.targetHasCanPublish ? input.targetCanPublish : false;
}

/** An ir.ui.view is unpublished when restricted to the unpublish group (website_page_properties.py:179-182). */
export function isIrUiViewUnpublished(input: {
  visibility: string | false | null;
  hasUnpublishGroupInImpliedIds: boolean;
}): boolean {
  return input.visibility === 'restricted_group' && input.hasUnpublishGroupInImpliedIds;
}

/** An ir.ui.view is published when it has no visibility restriction (website_page_properties.py:184-187). */
export function isIrUiViewPublished(visibility: string | false | null): boolean {
  return !visibility;
}

/** A non restricted visibility clears the groups on write (website_page.py:249-253). */
export function planVisibilityWrite(vals: Record<string, unknown>): Record<string, unknown> {
  if ('visibility' in vals && vals.visibility !== 'restricted_group') {
    return { ...vals, group_ids: false };
  }
  return vals;
}
