// Pure ports of the event JSON-LD structured data.
// Source: odoo-old/addons/website_event/models/event_event.py (pinned
// 67611077d3ee)
//   _prepare_jsonld_vals        :675-732
//   _get_ticket_offer_jsonlds   :734-739
//   _build_offer_jsonld_vals    :741-770
//   _get_breadcrumb_items       :772-777
//   _get_jsonld_dict            :779-787
// The record URL, website and ir.http resolves are inputs; the ORM reads stay
// in the caller.

import { textFromHtml } from './html';
import { toIsoDatetime } from './jsonld';
import { urlJoin } from './urls';

export interface JsonldTicketInput {
  readonly name: string;
  readonly isExpired: boolean;
  readonly isSoldOut: boolean;
  readonly seatsLimited: boolean;
  readonly seatsAvailable: number;
  readonly startSaleDatetime: Date | null;
  readonly endSaleDatetime: Date | null;
}

export interface OfferValuesInput {
  readonly ticket: JsonldTicketInput;
  /** `company_id.currency_id.name`. */
  readonly currencyName: string;
  /** `event.website_url`. */
  readonly eventWebsiteUrl: string;
  /** `event.get_base_url()`. */
  readonly eventBaseUrl: string;
  /** `env.website.get_base_url()`, null outside a website request. */
  readonly websiteBaseUrl?: string | null;
  /** `ir.http._url_for(path)`, the identity when no rewrite is loaded. */
  readonly localizeUrl?: (path: string) => string;
}

/**
 * `_build_offer_jsonld_vals` (:741-770): an Offer per ticket, price 0 (the
 * price is overridden by the sale bridge), availability from sold-out and
 * expiry, inventory when seats are limited, the sale window, and the
 * registration URL of the event (or visited website) when available.
 */
export function buildOfferJsonldVals(input: OfferValuesInput): Record<string, unknown> {
  const ticket = input.ticket;
  const isAvailable = !(ticket.isSoldOut || ticket.isExpired);
  const offer: Record<string, unknown> = {
    '@type': 'Offer',
    name: ticket.name,
    price: 0,
    priceCurrency: input.currencyName,
    availability: isAvailable ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut',
  };
  if (ticket.seatsLimited) {
    offer.inventoryLevel = { '@type': 'QuantitativeValue', value: ticket.seatsAvailable };
  }
  if (ticket.startSaleDatetime) {
    offer.validFrom = toIsoDatetime(ticket.startSaleDatetime);
  }
  if (ticket.endSaleDatetime) {
    offer.validThrough = toIsoDatetime(ticket.endSaleDatetime);
  }
  if (isAvailable) {
    let registerPath = input.eventWebsiteUrl + '/register';
    let baseUrl = input.eventBaseUrl;
    if (input.websiteBaseUrl) {
      registerPath = (input.localizeUrl ?? ((path: string) => path))(registerPath);
      baseUrl = input.websiteBaseUrl;
    }
    offer.url = urlJoin(baseUrl, registerPath);
  }
  return offer;
}

/**
 * `_get_ticket_offer_jsonlds` (:734-739): one offer per non-expired ticket,
 * in ticket order.
 */
export function getTicketOfferJsonlds(
  tickets: readonly JsonldTicketInput[],
  common: Omit<OfferValuesInput, 'ticket'>,
): Record<string, unknown>[] {
  return tickets
    .filter((ticket) => !ticket.isExpired)
    .map((ticket) => buildOfferJsonldVals({ ...common, ticket }));
}

export interface JsonldOrganizer {
  readonly isCompany: boolean;
  readonly name: string;
  readonly website: string | null;
}

export interface JsonldEventInput {
  readonly isDone: boolean;
  readonly websiteVisibility: string;
  readonly baseUrl: string;
  readonly addressId: bigint | null;
  readonly addressName: string | null;
  readonly addressCity: string | null;
  /** `_build_postaladdress_jsonld_vals(address)`. */
  readonly postalAddress: Record<string, unknown>;
  readonly companyCountryCode: string | null;
  readonly eventShareUrl: string | null;
  readonly subtitle: string | null;
  readonly description: string | null;
  readonly kanbanState: string;
  /** `_get_localized_absolute_url()`. */
  readonly eventUrl: string;
  readonly name: string;
  readonly dateBegin: Date | null;
  readonly dateEnd: Date | null;
  readonly imageUrl: string | null;
  readonly organizer: JsonldOrganizer | null;
  readonly offers: readonly Record<string, unknown>[];
}

/**
 * `_prepare_jsonld_vals` (:675-732): the Event schema for a public event that
 * is not done, {} otherwise. A physical event is a Place with its postal
 * address, an online one a VirtualLocation; the description falls back on the
 * plain text of the HTML description.
 */
export function prepareJsonldVals(input: JsonldEventInput): Record<string, unknown> {
  if (input.isDone || input.websiteVisibility !== 'public') {
    return {};
  }
  let location: Record<string, unknown>;
  let attendanceMode: string;
  if (input.addressId) {
    location = { '@type': 'Place' };
    const placeName = input.addressName || input.addressCity;
    if (placeName) location.name = placeName;
    if (Object.keys(input.postalAddress).length > 0) {
      const postal = { ...input.postalAddress };
      if (!('addressCountry' in postal) && input.companyCountryCode) {
        postal.addressCountry = input.companyCountryCode;
      }
      location.address = postal;
    }
    attendanceMode = 'OfflineEventAttendanceMode';
  } else {
    location = { '@type': 'VirtualLocation', url: input.eventShareUrl };
    attendanceMode = 'OnlineEventAttendanceMode';
  }
  const description =
    input.subtitle || (input.description ? textFromHtml(input.description, true) : null);
  const eventStatus = input.kanbanState === 'cancel' ? 'EventCancelled' : 'EventScheduled';
  const vals: Record<string, unknown> = {
    '@type': 'Event',
    '@id': input.eventUrl + '/#event',
    name: input.name,
    url: input.eventUrl,
    startDate: toIsoDatetime(input.dateBegin),
    endDate: toIsoDatetime(input.dateEnd),
    eventStatus: 'https://schema.org/' + eventStatus,
    eventAttendanceMode: 'https://schema.org/' + attendanceMode,
    location,
  };
  if (input.offers.length > 0) vals.offers = input.offers;
  if (description) vals.description = description;
  if (input.imageUrl) vals.image = input.baseUrl + input.imageUrl;
  if (input.organizer) {
    if (input.organizer.isCompany) {
      vals.organizer = { '@id': input.baseUrl + '/#organization' };
    } else {
      const organizer: Record<string, unknown> = {
        '@type': 'Organization',
        name: input.organizer.name,
      };
      if (input.organizer.website) organizer.url = input.organizer.website;
      vals.organizer = organizer;
    }
  }
  return vals;
}

export type BreadcrumbItem = readonly [name: string, url: string];

export interface BreadcrumbInput {
  readonly isDetailPage: boolean;
  readonly name: string;
  readonly websiteUrl: string;
}

/**
 * `_get_breadcrumb_items` (:772-777): Home, Events, and the event itself on a
 * detail page.
 */
export function getBreadcrumbItems(input: BreadcrumbInput): BreadcrumbItem[] {
  const items: BreadcrumbItem[] = [
    ['Home', '/'],
    ['Events', '/event'],
  ];
  if (input.isDetailPage) items.push([input.name, input.websiteUrl]);
  return items;
}

export interface JsonldDictInput {
  readonly isDetailPage: boolean;
  /** `website._prepare_jsonld_vals()`, the parent list entry. */
  readonly websiteSchema: Record<string, unknown>;
  /** `_prepare_jsonld_vals()` of the event, {} when it contributes nothing. */
  readonly eventVals: Record<string, unknown>;
  /** CollectionPage values of the event list, null when there are no events. */
  readonly collectionVals: Record<string, unknown> | null;
}

/**
 * `_get_jsonld_dict` (:779-787): the website schema, then the event schema on
 * a detail page or the collection page of the listed events.
 */
export function getJsonldDict(input: JsonldDictInput): Record<string, unknown>[] {
  const schemas: Record<string, unknown>[] = [input.websiteSchema];
  if (input.isDetailPage) {
    if (Object.keys(input.eventVals).length > 0) schemas.push(input.eventVals);
  } else if (input.collectionVals) {
    schemas.push(input.collectionVals);
  }
  return schemas;
}
