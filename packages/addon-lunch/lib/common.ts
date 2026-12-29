// Shared selections, defaults and Odoo domain helpers for the lunch ports.
// Source: odoo-old/addons/lunch (pinned 67611077d3ee) and
// odoo-old/odoo/fields.py (Domain).

/** WEEKDAY_TO_NAME, the weekday field names of lunch.alert and lunch.supplier. */
export const WEEKDAY_TO_NAME = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type WeekdayName = (typeof WEEKDAY_TO_NAME)[number];
export type Weekdays = Readonly<Record<WeekdayName, boolean>>;

/** Every weekday enabled, the lunch.alert field defaults. */
export const ALL_WEEKDAYS: Weekdays = {
  mon: true,
  tue: true,
  wed: true,
  thu: true,
  fri: true,
  sat: true,
  sun: true,
};

/** Monday to Friday, the lunch.supplier field defaults. */
export const WORK_WEEK: Weekdays = {
  mon: true,
  tue: true,
  wed: true,
  thu: true,
  fri: true,
  sat: false,
  sun: false,
};

/** lunch.order state selection, in Odoo declaration order. */
export const LUNCH_ORDER_STATES = ['new', 'ordered', 'sent', 'confirmed', 'cancelled'] as const;
export type LunchOrderState = (typeof LUNCH_ORDER_STATES)[number];

export const LUNCH_ORDER_STATE_SELECTION: Readonly<Record<LunchOrderState, string>> = {
  new: 'To Order',
  ordered: 'Ordered',
  sent: 'Sent',
  confirmed: 'Received',
  cancelled: 'Cancelled',
};

/** A domain leaf, ('field', 'operator', value), like an Odoo tuple. */
export type DomainLeaf = readonly [field: string, operator: string, value: unknown];

/** An Odoo domain in prefix notation; '&', '|' and '!' join sub-domains. */
export type OdooDomain = readonly (DomainLeaf | '&' | '|' | '!')[];

export function domainLeaf(field: string, operator: string, value: unknown): DomainLeaf {
  return [field, operator, value];
}

/** A domain or a single leaf, accepted where Odoo builds a domain from leaves. */
export type DomainLike = OdooDomain | DomainLeaf;

function isDomainLeaf(domain: DomainLike): domain is DomainLeaf {
  return (
    Array.isArray(domain) &&
    domain.length === 3 &&
    typeof domain[0] === 'string' &&
    typeof domain[1] === 'string'
  );
}

function toOdooDomain(domain: DomainLike): OdooDomain {
  return isDomainLeaf(domain) ? [domain] : domain;
}

/** Domain.AND: binary '&' nodes, left-nested for more than two domains. */
export function andDomains(...domains: readonly DomainLike[]): OdooDomain {
  const [first, ...rest] = domains.map(toOdooDomain);
  if (!first) return [];
  return rest.reduce<OdooDomain>((left, right) => ['&', ...left, ...right], first);
}

/** Domain.OR: binary '|' nodes, left-nested for more than two domains. */
export function orDomains(...domains: readonly DomainLike[]): OdooDomain {
  const [first, ...rest] = domains.map(toOdooDomain);
  if (!first) return [];
  return rest.reduce<OdooDomain>((left, right) => ['|', ...left, ...right], first);
}
