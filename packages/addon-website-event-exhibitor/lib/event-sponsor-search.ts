// Pure event.sponsor search, JSON-LD, breadcrumb and read-marshalling values.
// Source: odoo-old/addons/website_event_exhibitor/models/event_sponsor.py
// (pinned 67611077d3ee) and controllers/exhibitor.py:183-213. Slugs, image
// urls, format_duration and the ORM read stay with the caller.

import type { DomainLeaf, IdName } from './types';

/** `_search_get_detail` (:177-194) field mapping. */
export interface SponsorSearchFieldMapping {
  readonly name: string;
  readonly type: 'text';
  readonly match?: boolean;
  readonly truncate?: boolean;
  readonly html?: boolean;
}

export interface SponsorSearchDetail {
  readonly model: 'event.sponsor';
  readonly baseDomain: readonly DomainLeaf[];
  readonly searchFields: readonly string[];
  readonly fetchFields: readonly string[];
  readonly mapping: Readonly<Record<string, SponsorSearchFieldMapping>>;
  readonly icon: 'oi_black-tie';
  readonly order: string;
  readonly groupName: string;
}

export interface SponsorSearchDetailInput {
  /** `ir.http._unslug(options['event'])[1]`, the event id. */
  readonly eventId: number;
  readonly order: string;
  readonly sponsorsLabel: string;
}

/** `_search_get_detail`: the website search descriptor for exhibitors. */
export function getSponsorSearchDetail(input: SponsorSearchDetailInput): SponsorSearchDetail {
  return {
    model: 'event.sponsor',
    baseDomain: [
      ['event_id', '=', input.eventId],
      ['exhibitor_type', '!=', 'sponsor'],
    ],
    searchFields: ['name', 'website_description'],
    fetchFields: ['name', 'website_url', 'website_description'],
    mapping: {
      name: { name: 'name', type: 'text', match: true },
      website_url: { name: 'website_url', type: 'text', truncate: false },
      description: {
        name: 'website_description',
        type: 'text',
        truncate: true,
        html: true,
        match: true,
      },
    },
    icon: 'oi_black-tie',
    order: input.order,
    groupName: input.sponsorsLabel,
  };
}

export interface JsonldSponsorInput {
  /** `partner_id.is_company`. */
  readonly isCompany: boolean;
  readonly name: string;
  /** `_get_localized_absolute_url()` of the sponsor. */
  readonly sponsorUrl: string;
  readonly subtitle: string | null;
  readonly phone: string | null;
  readonly email: string | null;
  readonly url: string | null;
  readonly websiteImageUrl: string | null;
  /** `get_base_url()`, prefixed to the image url. */
  readonly baseUrl: string;
}

/** `_prepare_jsonld_vals` (:211-232). */
export function prepareJsonldVals(input: JsonldSponsorInput): Record<string, unknown> {
  const schemaType = input.isCompany ? 'Organization' : 'Person';
  const vals: Record<string, unknown> = {
    '@type': schemaType,
    '@id': `${input.sponsorUrl}/#${schemaType.toLowerCase()}`,
    name: input.name,
    mainEntityOfPage: input.sponsorUrl,
  };
  if (input.subtitle) vals.description = input.subtitle;
  if (input.phone) vals.telephone = input.phone;
  if (input.email) vals.email = input.email;
  if (input.url) vals.url = input.url;
  if (input.websiteImageUrl) vals.image = `${input.baseUrl}${input.websiteImageUrl}`;
  return vals;
}

/** `_build_profilepage_jsonld_vals` (:249-255). */
export function buildProfilePageJsonldVals(
  localizedAbsoluteUrl: string,
  mainEntity: Record<string, unknown>,
): Record<string, unknown> {
  return {
    '@type': 'ProfilePage',
    url: localizedAbsoluteUrl,
    mainEntity,
  };
}

export interface SponsorJsonldPlanInput {
  /** `bool(self)`: a saved sponsor. */
  readonly hasRecord: boolean;
  readonly isDetailPage: boolean;
  readonly localizedAbsoluteUrl: string;
  readonly mainEntity: Record<string, unknown>;
  readonly eventSlug: string;
  readonly exhibitorsLabel: string;
}

/**
 * `_get_jsonld_dict` (:257-268): the schema this addon appends to the base
 * ones. The collection-page values themselves come from the website mixin and
 * stay with the caller.
 */
export type SponsorJsonldPlan =
  | { readonly kind: 'profile'; readonly values: Record<string, unknown> }
  | { readonly kind: 'collection'; readonly title: string; readonly url: string };

export function planSponsorJsonld(input: SponsorJsonldPlanInput): SponsorJsonldPlan | null {
  if (!input.hasRecord) return null;
  if (input.isDetailPage) {
    return {
      kind: 'profile',
      values: buildProfilePageJsonldVals(input.localizedAbsoluteUrl, input.mainEntity),
    };
  }
  return {
    kind: 'collection',
    title: input.exhibitorsLabel,
    url: `/event/${input.eventSlug}/exhibitors`,
  };
}

/** One breadcrumb item: `(label, url)`. */
export type BreadcrumbItem = readonly [label: string, url: string];

export interface BreadcrumbInput {
  readonly baseItems: readonly BreadcrumbItem[];
  readonly hasRecord: boolean;
  readonly eventName: string;
  readonly eventWebsiteUrl: string;
  readonly eventSlug: string;
  readonly sponsorName: string;
  readonly sponsorWebsiteUrl: string;
  readonly isDetailPage: boolean;
  readonly eventsLabel: string;
  readonly exhibitorsLabel: string;
}

/** `_get_breadcrumb_items` (:234-247). */
export function getBreadcrumbItems(input: BreadcrumbInput): BreadcrumbItem[] {
  const items: BreadcrumbItem[] = [...input.baseItems, [input.eventsLabel, '/event']];
  if (!input.hasRecord) return items;
  items.push([input.eventName, input.eventWebsiteUrl]);
  items.push([input.exhibitorsLabel, `/event/${input.eventSlug}/exhibitors`]);
  if (input.isDetailPage) items.push([input.sponsorName, input.sponsorWebsiteUrl]);
  return items;
}

/** Fields `event_sponsor_read` marshals (controllers/exhibitor.py:187-193). */
export const SPONSOR_READ_FIELDS = [
  'name',
  'subtitle',
  'url',
  'email',
  'phone',
  'website_description',
  'website_image_url',
  'hour_from',
  'hour_to',
  'is_in_opening_hours',
  'event_date_tz',
  'country_flag_url',
] as const;

export interface SponsorReadInput {
  readonly name: string | null;
  readonly subtitle: string | null;
  readonly url: string | null;
  readonly email: string | null;
  readonly phone: string | null;
  readonly websiteDescription: string | null;
  readonly websiteImageUrl: string | null;
  readonly hourFrom: number | null;
  readonly hourTo: number | null;
  readonly isInOpeningHours: boolean;
  readonly eventDateTz: string | null;
  readonly countryFlagUrl: string | null;
  readonly country: IdName | null;
  readonly sponsorType: IdName;
  readonly event: {
    readonly name: string;
    readonly isOngoing: boolean;
    readonly isDone: boolean;
    readonly startToday: boolean;
    readonly startRemaining: string;
    readonly dateBegin: Date;
  };
  /** `format_duration(hour_from)`, a caller format. */
  readonly hourFromStr: string;
  /** `format_duration(hour_to)`, a caller format. */
  readonly hourToStr: string;
}

/**
 * `event_sponsor_read` values (:183-213): the read fields, the country
 * fallbacks, the sudo'd sponsor type, the event flags and the hour strings.
 */
export function buildSponsorReadValues(input: SponsorReadInput): Record<string, unknown> {
  return {
    name: input.name,
    subtitle: input.subtitle,
    url: input.url,
    email: input.email,
    phone: input.phone,
    website_description: input.websiteDescription,
    website_image_url: input.websiteImageUrl,
    hour_from: input.hourFrom,
    hour_to: input.hourTo,
    is_in_opening_hours: input.isInOpeningHours,
    event_date_tz: input.eventDateTz,
    country_flag_url: input.countryFlagUrl,
    country_name: input.country ? input.country.name : null,
    country_id: input.country ? input.country.id : null,
    sponsor_type_name: input.sponsorType.name,
    sponsor_type_id: input.sponsorType.id,
    event_name: input.event.name,
    event_is_ongoing: input.event.isOngoing,
    event_is_done: input.event.isDone,
    event_start_today: input.event.startToday,
    event_start_remaining: input.event.startRemaining,
    event_date_begin: input.event.dateBegin,
    hour_from_str: input.hourFromStr,
    hour_to_str: input.hourToStr,
  };
}
