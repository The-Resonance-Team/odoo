// Pure port of Odoo 20 website_slides_forum controller behavior
// (odoo-old/addons/website_slides_forum/controllers/main.py).
// HTTP request, env browsing and super() merging stay with the caller.

/** Profile-parameter patch applied when a channel id is present. */
export type ForumProfilePatch =
  | { readonly forumId: bigint | number; readonly noForum: false }
  | { readonly noForum: true };

/**
 * Resolve the forum patch for the user profile parameters.
 *
 * Mirrors `_prepare_user_profile_parameters` (main.py:12-24): when the request
 * targets a channel, expose its forum (or mark that there is none). Returns
 * null when no channel_id is present so the caller leaves params unchanged.
 */
export function prepareUserProfileForumPatch(input: {
  readonly hasChannelId: boolean;
  readonly forumId?: bigint | number | null;
}): ForumProfilePatch | null {
  if (!input.hasChannelId) {
    return null;
  }
  if (input.forumId != null) {
    return { forumId: input.forumId, noForum: false };
  }
  return { noForum: true };
}
