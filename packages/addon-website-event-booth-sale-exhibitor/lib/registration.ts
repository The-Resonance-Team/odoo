// Pure port of website_event_booth_sale_exhibitor's event.booth.registration
// extension.
// Source: odoo-old/addons/website_event_booth_sale_exhibitor/models/
// event_booth_registration.py (pinned 67611077d3ee):
//   sponsor fields                  :10-15
//   _get_fields_for_booth_confirmation :17-21
// The addon bridges website_event_exhibitor and website_event_booth_sale:
// it adds sponsor fields to the sale registration and copies them to the
// booth on confirmation. The ORM field storage, HTML sanitization and the
// website tour are the caller's or out of scope.

/**
 * The sponsor fields added to the booth confirmation field list by
 * `_get_fields_for_booth_confirmation` (event_booth_registration.py:17-21).
 * They extend the base sale confirmation fields.
 */
export const SPONSOR_CONFIRMATION_FIELDS = [
  'sponsor_name',
  'sponsor_email',
  'sponsor_phone',
  'sponsor_subtitle',
  'sponsor_website_description',
  'sponsor_image_512',
] as const;

export type SponsorConfirmationField = (typeof SPONSOR_CONFIRMATION_FIELDS)[number];

/** Sponsor values carried by a booth registration (all non-relational). */
export interface SponsorBoothRegistrationSource {
  readonly sponsorName: string | null;
  readonly sponsorEmail: string | null;
  readonly sponsorPhone: string | null;
  readonly sponsorSubtitle: string | null;
  /** HTML description; sanitize_overridable in Odoo, carried as-is here. */
  readonly sponsorWebsiteDescription: string | null;
  /** Base64 image payload, or null when empty. */
  readonly sponsorImage512: string | null;
}

/** The sponsor confirmation values copied to the booth on confirmation. */
export interface SponsorConfirmationValues {
  readonly sponsor_name: string | null;
  readonly sponsor_email: string | null;
  readonly sponsor_phone: string | null;
  readonly sponsor_subtitle: string | null;
  readonly sponsor_website_description: string | null;
  readonly sponsor_image_512: string | null;
}

/**
 * `_get_fields_for_booth_confirmation` (event_booth_registration.py:17-21):
 * the base sale confirmation fields extended with the sponsor fields.
 */
export function getBoothConfirmationFields(baseFields: readonly string[]): readonly string[] {
  return [...baseFields, ...SPONSOR_CONFIRMATION_FIELDS];
}

/**
 * The sponsor part of the confirmation values (event_booth_registration.py:50-57
 * in event_booth_sale): each non-relational field is copied as-is.
 */
export function sponsorConfirmationValues(
  source: SponsorBoothRegistrationSource,
): SponsorConfirmationValues {
  return {
    sponsor_name: source.sponsorName,
    sponsor_email: source.sponsorEmail,
    sponsor_phone: source.sponsorPhone,
    sponsor_subtitle: source.sponsorSubtitle,
    sponsor_website_description: source.sponsorWebsiteDescription,
    sponsor_image_512: source.sponsorImage512,
  };
}

/**
 * Merge base sale confirmation values with the sponsor confirmation values,
 * mirroring `action_confirm` writing `_get_fields_for_booth_confirmation()`.
 */
export function withSponsorConfirmationValues<T extends Record<string, unknown>>(
  baseValues: T,
  source: SponsorBoothRegistrationSource,
): T & SponsorConfirmationValues {
  return { ...baseValues, ...sponsorConfirmationValues(source) };
}
