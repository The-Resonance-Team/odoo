// Pure ports of the portal_rating rating.rating publisher-comment behavior.
// Source: odoo-old/addons/portal_rating/models/rating_rating.py (pinned
// 67611077d3ee)
//   _synchronize_publisher_values        :48-58
//   _check_synchronize_publisher_values  :29-46
//   create / write                       :18-27 (orchestration; decisions ported)
// ORM recordsets, access checks, field.Datetime.now(), the xmlid lookup and
// the AccessError raise stay in the caller.

/** The access-error message raised when the write check fails (rating_rating.py:44-46). */
export const PUBLISHER_COMMENT_ACCESS_ERROR =
  'Updating rating comment require write access on related record';

/** Values consulted by publisher-comment synchronization (rating_rating.py:48-58). */
export interface PublisherSyncValues {
  readonly publisherComment?: string | null | false;
  readonly publisherDatetime?: string | null;
  readonly publisherId?: number | null;
}

/** Context needed to fill publisher defaults (rating_rating.py:54-57). */
export interface PublisherSyncContext {
  /** `fields.Datetime.now()`, provided by the caller. */
  readonly now: string;
  /** `self.env.user.partner_id.id`, or null when no partner. */
  readonly currentPartnerId: number | null;
}

/**
 * Whether the publisher values carry a comment that triggers synchronization
 * and the access check (rating_rating.py:53, 26).
 */
export function hasPublisherComment(values: PublisherSyncValues): boolean {
  return !!values.publisherComment;
}

/**
 * `_synchronize_publisher_values` (rating_rating.py:48-58): when a publisher
 * comment is set, default the datetime and partner when missing. The access
 * check that Odoo performs before defaulting is the caller's responsibility
 * (see `publisherAccessAllowedByEditorGroup` / `decidePublisherAccess`);
 * this function only computes the value defaults. Returns a new object when it
 * changes values, otherwise the original.
 */
export function synchronizePublisherValues<T extends PublisherSyncValues>(
  values: T,
  context: PublisherSyncContext,
): T {
  if (!hasPublisherComment(values)) {
    return values;
  }
  let changed = false;
  const out: {
    publisherComment?: string | null | false;
    publisherDatetime?: string | null;
    publisherId?: number | null;
  } = { ...values };
  if (!out.publisherDatetime) {
    out.publisherDatetime = context.now;
    changed = true;
  }
  if (!out.publisherId) {
    out.publisherId = context.currentPartnerId;
    changed = true;
  }
  return (changed ? { ...values, ...out } : values) as T;
}

/**
 * The editor-group bypass of `_check_synchronize_publisher_values`
 * (rating_rating.py:33-36): a resolved `website.group_website_restricted_editor`
 * whose membership grants the write unconditionally.
 */
export function publisherAccessAllowedByEditorGroup(input: {
  readonly editorGroupExists: boolean;
  readonly hasEditorGroup: boolean;
}): boolean {
  return input.editorGroupExists && input.hasEditorGroup;
}

/** The per-model write-access outcome supplied to `decidePublisherAccess`. */
export interface ModelWriteAccess {
  readonly model: string;
  readonly canWrite: boolean;
}

/**
 * `_check_synchronize_publisher_values` (rating_rating.py:33-46): the editor
 * group bypasses the check; otherwise every related model's records must be
 * writable. On the first model that cannot be written, Odoo raises an
 * AccessError with `PUBLISHER_COMMENT_ACCESS_ERROR`.
 */
export function decidePublisherAccess(input: {
  readonly editorGroupExists: boolean;
  readonly hasEditorGroup: boolean;
  readonly writeAccessByModel: readonly ModelWriteAccess[];
}): { readonly allowed: true } | { readonly allowed: false; readonly message: string } {
  if (
    publisherAccessAllowedByEditorGroup({
      editorGroupExists: input.editorGroupExists,
      hasEditorGroup: input.hasEditorGroup,
    })
  ) {
    return { allowed: true };
  }
  for (const entry of input.writeAccessByModel) {
    if (!entry.canWrite) {
      return { allowed: false, message: PUBLISHER_COMMENT_ACCESS_ERROR };
    }
  }
  return { allowed: true };
}
