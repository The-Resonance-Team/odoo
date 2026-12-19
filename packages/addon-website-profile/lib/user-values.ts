// Pure ports of the website_profile user value builders.
// Source: odoo-old/addons/website_profile/controllers/main.py (pinned
// 67611077d3ee):
// - _prepare_user_values         :62-70
// - _prepare_user_profile_values :75-82
// - _prepare_all_users_values    :193-205

export interface SessionValidationFlags {
  readonly validationEmailSent?: boolean;
  readonly validationEmailDone?: boolean;
}

export interface PrepareUserValuesInput {
  readonly user: unknown;
  readonly isPublicUser: boolean;
  readonly session?: SessionValidationFlags;
}

export interface UserValues {
  readonly user: unknown;
  readonly isPublicUser: boolean;
  readonly validationEmailSent: boolean;
  readonly validationEmailDone: boolean;
}

/**
 * _prepare_user_values (controllers/main.py:62-70): the session flags default
 * to False. is_public_user comes from website.is_public_user(), passed in by
 * the caller; request/session access and the rendered user record are outside
 * this package.
 */
export function prepareUserValues(input: PrepareUserValuesInput): UserValues {
  return {
    user: input.user,
    isPublicUser: input.isPublicUser,
    validationEmailSent: input.session?.validationEmailSent ?? false,
    validationEmailDone: input.session?.validationEmailDone ?? false,
  };
}

/**
 * The kwargs.pop('edit_translations', None) of _prepare_user_values
 * (controllers/main.py:63), which avoids nuking edit_translations: the key is
 * removed from a copy of the parameters.
 */
export function stripEditTranslations<T extends Record<string, unknown>>(
  params: T,
): Omit<T, 'edit_translations'> {
  const { edit_translations: _editTranslations, ...rest } = params;
  return rest;
}

export interface PrepareUserProfileValuesInput {
  readonly currentUserId: number;
  readonly user: unknown;
  readonly hasPartner: boolean;
  readonly canEditCountry: boolean;
}

export interface UserProfileValues {
  readonly uid: number;
  readonly user: unknown;
  readonly mainObject: unknown;
  readonly isProfilePage: true;
  readonly canEditCountry: boolean;
}

/**
 * _prepare_user_profile_values (controllers/main.py:75-82): can_edit_country
 * is `user.partner_id and user.partner_id._can_edit_country()`, so a missing
 * partner is False regardless of the country flag.
 */
export function prepareUserProfileValues(input: PrepareUserProfileValuesInput): UserProfileValues {
  return {
    uid: input.currentUserId,
    user: input.user,
    mainObject: input.user,
    isProfilePage: true,
    canEditCountry: input.hasPartner && input.canEditCountry,
  };
}

export interface AllUsersValueInput {
  readonly id: number;
  readonly name: string;
  readonly companyName?: string | null;
  readonly rankName?: string | null;
  readonly karma: number;
  readonly badgeCount: number;
  readonly websitePublished: boolean;
}

export interface AllUsersValue {
  readonly id: number;
  readonly name: string;
  readonly companyName: string | null;
  readonly rank: string | null;
  readonly karma: number;
  readonly badgeCount: number;
  readonly websitePublished: boolean;
}

/**
 * _prepare_all_users_values (controllers/main.py:193-205): one value object
 * per user with id, name, company name, rank name, karma, badge count and
 * publication flag. Odoo's keys are company_name, rank and badge_count;
 * Many2one names are False on an empty record and become null. badge_count
 * counts every badge, not only published ones.
 */
export function prepareAllUsersValues(users: readonly AllUsersValueInput[]): AllUsersValue[] {
  return users.map((user) => ({
    id: user.id,
    name: user.name,
    companyName: user.companyName ?? null,
    rank: user.rankName ?? null,
    karma: user.karma,
    badgeCount: user.badgeCount,
    websitePublished: user.websitePublished,
  }));
}
