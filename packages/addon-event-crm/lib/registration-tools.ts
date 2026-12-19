// Pure ports of the event.registration tools that build lead values.
// Source: odoo-old/addons/event_crm/models/event_registration.py (pinned
// 67611077d3ee):
//   _get_lead_description             :280-299
//   _get_lead_description_registration :301-308
//   _get_lead_tracked_values          :310-328
//   _get_lead_grouping                :330-366
//   _get_lead_contact_fields          :372-377
//   _get_lead_description_fields      :379-384
//   _convert_value                    :392-398
// The markupsafe escaping of interpolated values is part of the description.

import { pythonStr, sortedById } from './records';

export const LEAD_CONTACT_FIELDS = ['name', 'email', 'phone', 'partner_id'] as const;
export const LEAD_DESCRIPTION_FIELDS = ['name', 'email', 'phone'] as const;

/**
 * `_get_lead_contact_fields` (event_registration.py:372-377): the registration
 * fields linked to a lead contact.
 */
export function getLeadContactFields(): readonly string[] {
  return LEAD_CONTACT_FIELDS;
}

/**
 * `_get_lead_description_fields` (event_registration.py:379-384): the
 * registration fields linked to the lead description.
 */
export function getLeadDescriptionFields(): readonly string[] {
  return LEAD_DESCRIPTION_FIELDS;
}

/** `markupsafe.escape`: &, <, >, ' and " as their HTML entities. */
export function escapeMarkup(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll("'", '&#39;')
    .replaceAll('"', '&#34;');
}

export interface DescriptionRegistration {
  readonly name: string | null;
  /** `partner_id`; null when unset. */
  readonly partner: { readonly name: string | null } | null;
  readonly email: string | null;
  readonly phone: string | null;
}

export interface LeadDescriptionOptions {
  readonly prefix?: string | null;
  /** Odoo's `line_counter`; true (an ordered list) by default. */
  readonly lineCounter?: boolean;
  readonly lineSuffix?: string | null;
}

/**
 * `_get_lead_description_registration` (event_registration.py:301-308): the
 * line names the registration, its partner or its email, then the non-empty
 * email and phone, then the suffix. Values are escaped like Markup does.
 */
export function getLeadDescriptionRegistration(
  registration: DescriptionRegistration,
  options: { readonly lineSuffix?: string | null } = {},
): string {
  const name = pythonStr(registration.name || registration.partner?.name || registration.email);
  const details = [registration.email, registration.phone].filter((value): value is string =>
    Boolean(value),
  );
  const suffix = options.lineSuffix ? ` ${options.lineSuffix}` : '';
  const content = `${name} (${details.join(' - ')})${suffix}`;
  return `<li>${escapeMarkup(content)}</li>`;
}

/**
 * `_get_lead_description` (event_registration.py:280-299): a prefix, a
 * `<br/>`, then one line per registration in an ordered list
 * (`lineCounter`) or an unordered one.
 */
export function getLeadDescription(
  registrations: readonly DescriptionRegistration[],
  options: LeadDescriptionOptions = {},
): string {
  const lines = registrations.map((registration) =>
    getLeadDescriptionRegistration(registration, { lineSuffix: options.lineSuffix ?? null }),
  );
  const listTag = options.lineCounter === false ? 'ul' : 'ol';
  return `${options.prefix ?? ''}<br/><${listTag}>${lines.join('')}</${listTag}>`;
}

export type RegistrationFieldType = 'many2one' | 'many2many' | 'one2many' | (string & {}) | null;

function toId(value: unknown): unknown {
  if (typeof value === 'object' && value !== null && 'id' in value) {
    return (value as { readonly id: unknown }).id;
  }
  return value;
}

/**
 * `_convert_value` (event_registration.py:392-398): a many2one becomes its id
 * and a many2many/one2many its id list; anything else is kept. The ports carry
 * plain ids, so this also accepts a `{ id }` record for callers that keep one.
 */
export function convertRegistrationValue(
  value: unknown,
  fieldType: RegistrationFieldType,
): unknown {
  if (fieldType === 'many2one') {
    return toId(value);
  }
  if (fieldType === 'many2many' || fieldType === 'one2many') {
    return Array.isArray(value) ? value.map(toId) : value;
  }
  return value;
}

export interface TrackedRegistration {
  readonly id: bigint;
  /** Registration field values by Odoo field name. */
  readonly values: Readonly<Record<string, unknown>>;
}

/**
 * `_get_lead_tracked_values` (event_registration.py:310-328): for each
 * registration, the union of the contact and description fields, converted to
 * write values. Field types come from the caller's model metadata; the known
 * fields default to char except partner_id, which is a many2one.
 */
export function getLeadTrackedValues(
  registrations: readonly TrackedRegistration[],
  fieldTypes: Readonly<Record<string, RegistrationFieldType>> = {},
): Map<bigint, Readonly<Record<string, unknown>>> {
  const trackedFields = [...new Set([...LEAD_CONTACT_FIELDS, ...LEAD_DESCRIPTION_FIELDS])];
  const tracked = new Map<bigint, Readonly<Record<string, unknown>>>();
  for (const registration of registrations) {
    const values: Record<string, unknown> = {};
    for (const field of trackedFields) {
      const fieldType = fieldTypes[field] ?? (field === 'partner_id' ? 'many2one' : 'char');
      values[field] = convertRegistrationValue(registration.values[field], fieldType);
    }
    tracked.set(registration.id, values);
  }
  return tracked;
}

export interface GroupingRegistration {
  readonly id: bigint;
  readonly eventId: bigint;
  /**
   * `create_date`, used as an exact grouping key. A string keeps the Odoo
   * datetime comparison; null groups like an unset value.
   */
  readonly createDate: string | null;
}

export interface LeadGroup<R> {
  readonly createDate: string | null;
  readonly eventId: bigint;
  readonly registrations: readonly R[];
}

export interface RuleRegistrations<R> {
  readonly ruleId: bigint;
  readonly registrations: readonly R[];
}

/**
 * `_get_lead_grouping` (event_registration.py:330-366): registrations are
 * grouped by event then create date, preserving order, and each rule gets every
 * group intersected with its own registrations, sorted by id. Odoo has no
 * existing lead to update in the event-only flow, so the first tuple item is
 * always empty.
 */
export function getLeadGrouping<R extends GroupingRegistration>(
  registrations: readonly R[],
  rules: readonly { readonly id: bigint }[],
  ruleToNewRegs: readonly RuleRegistrations<R>[],
): Map<bigint, readonly LeadGroup<R>[]> {
  const grouped = new Map<bigint, Map<string | null, R[]>>();
  for (const registration of registrations) {
    const byDate = grouped.get(registration.eventId) ?? new Map<string | null, R[]>();
    const group = byDate.get(registration.createDate) ?? [];
    group.push(registration);
    byDate.set(registration.createDate, group);
    grouped.set(registration.eventId, byDate);
  }

  const registrationsByRule = new Map(
    ruleToNewRegs.map((entry) => [entry.ruleId, entry.registrations]),
  );
  const result = new Map<bigint, readonly LeadGroup<R>[]>();
  for (const rule of rules) {
    const ruleRegistrations = new Set(
      (registrationsByRule.get(rule.id) ?? []).map((reg) => reg.id),
    );
    const groups: LeadGroup<R>[] = [];
    for (const [eventId, byDate] of grouped) {
      for (const [createDate, group] of byDate) {
        groups.push({
          createDate,
          eventId,
          registrations: sortedById(
            group.filter((registration) => ruleRegistrations.has(registration.id)),
          ),
        });
      }
    }
    result.set(rule.id, groups);
  }
  return result;
}
