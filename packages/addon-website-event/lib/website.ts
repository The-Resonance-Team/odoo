// Pure ports of the website model and small event model extensions.
// Source: odoo-old/addons/website_event/models/website.py (pinned
// 67611077d3ee)
//   new_page (template choice only) :14-72
//   get_suggested_controllers      :74-77
//   get_cta_data                   :79-84
//   _get_search_scopes             :86-90
//   _search_get_details            :92-96
// and the event extensions
//   event_tag.default_get          event_tag.py:10-15
//   event_tag_category._default_is_published event_tag_category.py:11-12
//   event_type._compute_community_menu event_type.py:15-18
//   event_registration._get_website_registration_allowed_fields
//     event_registration.py:11-12
//   event_registration.get_base_url event_registration.py:14-17
// The ORM searches, page creation and rendering stay in the caller.

export type ControllerSuggestion = readonly [label: string, url: string, module: string];

/**
 * `get_suggested_controllers` (website.py:74-77): the parent suggestions plus
 * the Events controller.
 */
export function getSuggestedControllers(
  base: readonly ControllerSuggestion[],
): ControllerSuggestion[] {
  return [...base, ['Events', '/event', 'website_event']];
}

export interface CtaData {
  readonly cta_btn_text?: string;
  readonly cta_btn_href?: string;
  readonly [key: string]: unknown;
}

export interface CtaDataInput {
  readonly websitePurpose: string;
  readonly websiteType: string;
  readonly ctaData: CtaData;
}

/**
 * `get_cta_data` (website.py:79-84): a "sell more" event website points its
 * call to action at the next events.
 */
export function getCtaData(input: CtaDataInput): CtaData {
  if (input.websitePurpose === 'sell_more' && input.websiteType === 'event') {
    return { cta_btn_text: 'Next Events', cta_btn_href: '/event' };
  }
  return input.ctaData;
}

export interface SearchScope {
  readonly label: string;
  readonly url: string;
}

/**
 * `_get_search_scopes` (website.py:86-90): the parent scopes plus the events
 * scope, which points at /events while the controller serves /event.
 */
export function getSearchScopes(
  base: Readonly<Record<string, SearchScope>>,
): Record<string, SearchScope> {
  return { ...base, events: { label: 'Events', url: '/events' } };
}

export interface SearchDetailsInput<Detail> {
  readonly searchType: string;
  readonly details: readonly Detail[];
  readonly eventDetail: Detail;
}

/**
 * `_search_get_details` (website.py:92-96): the event detail joins the
 * results for the events, event_event and all search types.
 */
export function appendEventSearchDetail<Detail>(input: SearchDetailsInput<Detail>): Detail[] {
  const matches = ['events', 'event_event', 'all'].includes(input.searchType);
  return matches ? [...input.details, input.eventDetail] : [...input.details];
}

export interface EventPageTemplateInput {
  readonly template: string;
  readonly name: string | null;
  /** website.event.menu found for '/' + name. */
  readonly hasWebsiteEventMenu: boolean;
}

/**
 * `new_page` template choice (website.py:36-43): a default page created for an
 * event path becomes an event layout page.
 */
export function isEventPageTemplate(input: EventPageTemplateInput): string {
  if (
    input.template === 'website.default_page' &&
    input.name &&
    input.name.startsWith('event/') &&
    input.hasWebsiteEventMenu
  ) {
    return 'website_event.layout';
  }
  return input.template;
}

/** `event.tag.default_get` (event_tag.py:10-15): the context website default. */
export function defaultEventTagWebsiteId(contextWebsiteId: bigint | null): bigint | null {
  return contextWebsiteId;
}

/** `event.tag.category._default_is_published` (event_tag_category.py:11-12): true. */
export function defaultTagCategoryIsPublished(): boolean {
  return true;
}

/** `event.type._compute_community_menu` (event_type.py:15-18): follows website menu. */
export function computeEventTypeCommunityMenu(websiteMenu: boolean): boolean {
  return Boolean(websiteMenu);
}

/** `_get_website_registration_allowed_fields` (event_registration.py:11-12). */
export const WEBSITE_REGISTRATION_ALLOWED_FIELDS: ReadonlySet<string> = new Set([
  'name',
  'phone',
  'email',
  'company_name',
  'event_id',
  'event_slot_id',
  'event_ticket_id',
]);

export function getWebsiteRegistrationAllowedFields(): ReadonlySet<string> {
  return WEBSITE_REGISTRATION_ALLOWED_FIELDS;
}

export interface RegistrationBaseUrlInput {
  readonly eventBaseUrl: string | null;
  /** `super().get_base_url()`, the web.base.url parameter. */
  readonly defaultBaseUrl: string;
}

/**
 * `event.registration.get_base_url` (event_registration.py:14-17): the event's
 * base URL when the registration has an event, the default otherwise.
 */
export function registrationBaseUrl(input: RegistrationBaseUrlInput): string {
  return input.eventBaseUrl ?? input.defaultBaseUrl;
}
