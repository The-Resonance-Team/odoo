// Pure ports of the website_profile edit and portal validation decisions.
// Source: odoo-old/addons/website_profile (pinned 67611077d3ee):
// - controllers/main.py save_edited_profile :129-152
// - views/website_profile.xml edit button   :104,117
// - controllers/portal.py                   :10-19

/** The English source string raised at controllers/main.py:134. */
export const EDIT_PROFILE_DENIED_MESSAGE = 'You are not allowed to edit this user';

/** The English source string raised at controllers/main.py:151. */
export const COUNTRY_CHANGE_DENIED_MESSAGE =
  'Changing the country is not allowed once document(s) have been issued for your account. Please contact us directly for this operation.';

export interface ProfileEditPermissionInput {
  readonly isAdmin: boolean;
  readonly isOwnProfile: boolean;
  readonly karma: number;
}

/**
 * The edit permission of save_edited_profile (controllers/main.py:133-134)
 * and the EDIT button (views/website_profile.xml:104,117): an admin may
 * always edit; otherwise it must be the user's own profile with non-zero
 * karma.
 */
export function canEditProfile(input: ProfileEditPermissionInput): boolean {
  return input.isAdmin || (input.isOwnProfile && input.karma !== 0);
}

/**
 * The UserError decision of save_edited_profile (controllers/main.py:133-134):
 * the denial message, or null when the edit is allowed.
 */
export function checkProfileEditAllowed(input: ProfileEditPermissionInput): string | null {
  return canEditProfile(input) ? null : EDIT_PROFILE_DENIED_MESSAGE;
}

/**
 * The user selection of save_edited_profile (controllers/main.py:131-132):
 * int(kwargs.get('user_id', 0)) or request.env.uid, so 0 and an absent id fall
 * back to the current user.
 */
export function resolveEditedUserId(
  requestedUserId: number | null | undefined,
  currentUserId: number,
): number {
  return requestedUserId || currentUserId;
}

export interface ProfileEditValues {
  readonly name: unknown;
  readonly website: unknown;
  readonly email: unknown;
  readonly city: unknown;
  readonly countryId: unknown;
  readonly websiteDescription: unknown;
  readonly image1920?: unknown;
  readonly websitePublished?: unknown;
}

/**
 * The qcontext of save_edited_profile (controllers/main.py:135-148): name,
 * website, email, city, country_id and website_description always (undefined
 * mirrors a missing kwarg/None); image_1920 only when the key is present; and
 * website_published only when the edited user is the current user. Odoo keys
 * country_id/website_description/image_1920/website_published become
 * countryId/websiteDescription/image1920/websitePublished.
 */
export function editProfileValues(
  kwargs: Readonly<Record<string, unknown>>,
  input: { readonly currentUserId: number; readonly userId: number },
): ProfileEditValues {
  const values: {
    name: unknown;
    website: unknown;
    email: unknown;
    city: unknown;
    countryId: unknown;
    websiteDescription: unknown;
    image1920?: unknown;
    websitePublished?: unknown;
  } = {
    name: kwargs.name,
    website: kwargs.website,
    email: kwargs.email,
    city: kwargs.city,
    countryId: kwargs.country_id,
    websiteDescription: kwargs.website_description,
  };
  if (Object.hasOwn(kwargs, 'image_1920')) {
    values.image1920 = kwargs.image_1920;
  }
  if (input.currentUserId === input.userId) {
    values.websitePublished = kwargs.website_published;
  }
  return values;
}

export interface CountryChangeInput {
  readonly canEditCountry: boolean;
  /** qcontext.get('country_id'): undefined when the kwarg is absent. */
  readonly newCountryId: number | null | undefined;
  /** user.partner_id.country_id.id: null for an empty Many2one (Odoo False). */
  readonly currentCountryId: number | null | undefined;
}

/**
 * The UserError decision of save_edited_profile (controllers/main.py:150-151):
 * when the partner cannot edit its country and the values differ, deny.
 * Python compares None (absent kwarg) with False (empty Many2one) as
 * different, so undefined and null are not interchangeable here.
 */
export function checkCountryChangeAllowed(input: CountryChangeInput): string | null {
  if (!input.canEditCountry && input.newCountryId !== input.currentCountryId) {
    return COUNTRY_CHANGE_DENIED_MESSAGE;
  }
  return null;
}

export interface AddressValidationInput {
  readonly isCurrentUserPartner: boolean;
  readonly addressValues: Readonly<Record<string, unknown>>;
  readonly partnerEmail: string | null | undefined;
}

/**
 * CustomerPortalProfile._validate_address_values (controllers/portal.py:10-19):
 * the email-validated button is hidden (session validation_email_sent set to
 * False) when the saved partner is the current user's, the values contain an
 * email key (presence, even undefined), and the email differs from the
 * partner's. The session write and the super() call are outside this package.
 */
export function shouldResetValidationEmailSent(input: AddressValidationInput): boolean {
  return (
    input.isCurrentUserPartner &&
    Object.hasOwn(input.addressValues, 'email') &&
    input.addressValues.email !== input.partnerEmail
  );
}
