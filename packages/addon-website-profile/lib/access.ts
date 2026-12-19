// Pure ports of the website_profile access decisions.
// Source: odoo-old/addons/website_profile (pinned 67611077d3ee):
// - controllers/main.py _check_avatar_access       :29-39
// - controllers/main.py _check_user_profile_access :41-60
// - models/website.py karma_profile_min default     :7-10

/** website.karma_profile_min default (models/website.py:10). */
export const DEFAULT_KARMA_PROFILE_MIN = 150;

/** The user fields _check_avatar_access reads (controllers/main.py:34-38). */
export interface AvatarUser {
  readonly websitePublished: boolean;
  readonly karma: number;
}

/**
 * _check_avatar_access (controllers/main.py:29-39): the avatar is served
 * independently of access rights only for an existing user that is published
 * and has karma. The Python try/except around browse/exists becomes a null
 * user.
 */
export function checkAvatarAccess(user: AvatarUser | null | undefined): boolean {
  if (!user) {
    return false;
  }
  return user.websitePublished && user.karma > 0;
}

/** Why _check_user_profile_access denies a profile (controllers/main.py:53-59). */
export type ProfileAccessReason = 'private' | 'not_found' | 'karma';

/**
 * The record/exception result of _check_user_profile_access, reduced to the
 * decision: allowed, or denied for a reason.
 */
export type ProfileAccessDecision =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly reason: ProfileAccessReason };

export interface ProfileAccessInput {
  readonly userId: number;
  readonly currentUserId: number;
  readonly userExists: boolean;
  readonly websitePublished: boolean;
  readonly visitorKarma: number;
  /** website.karma_profile_min; defaults to 150 (models/website.py:10). */
  readonly karmaProfileMin?: number;
}

/**
 * _check_user_profile_access (controllers/main.py:41-60). Odoo's branch order
 * is kept: the visitor's own profile is always allowed; an unpublished
 * profile is private; a missing profile is a 404; and only then is the
 * visitor karma compared with website.karma_profile_min (strictly less is
 * denied). Odoo returns a translated denial string and raises NotFound; this
 * returns a decision instead.
 */
export function checkUserProfileAccess(input: ProfileAccessInput): ProfileAccessDecision {
  if (input.userId === input.currentUserId) {
    return { allowed: true };
  }
  if (!input.websitePublished) {
    return { allowed: false, reason: 'private' };
  }
  if (!input.userExists) {
    return { allowed: false, reason: 'not_found' };
  }
  if (input.visitorKarma < (input.karmaProfileMin ?? DEFAULT_KARMA_PROFILE_MIN)) {
    return { allowed: false, reason: 'karma' };
  }
  return { allowed: true };
}

/** The English source strings of the two denial reasons (main.py:54,59). */
export const PROFILE_PRIVATE_MESSAGE = 'This profile is private!';
export const PROFILE_KARMA_MESSAGE = "Not have enough karma to view other users' profile.";

/**
 * The denial string Odoo renders for a reason (main.py:54,59), or null for a
 * missing profile, which Odoo answers with a 404 instead.
 */
export function profileAccessDenialMessage(reason: ProfileAccessReason): string | null {
  if (reason === 'private') {
    return PROFILE_PRIVATE_MESSAGE;
  }
  if (reason === 'karma') {
    return PROFILE_KARMA_MESSAGE;
  }
  return null;
}

/** The image fields get_user_profile_avatar accepts (controllers/main.py:88). */
export const AVATAR_FIELDS = ['image_128', 'image_256', 'avatar_128', 'avatar_256'] as const;
export type AvatarField = (typeof AVATAR_FIELDS)[number];

/**
 * get_user_profile_avatar field whitelist (controllers/main.py:88-89): any
 * other field is Forbidden. The size guess and the binary stream are outside
 * this package.
 */
export function isAllowedAvatarField(field: string): field is AvatarField {
  return (AVATAR_FIELDS as readonly string[]).includes(field);
}
