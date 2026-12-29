// Pure ports of the /my/leads and /my/opportunities portal controllers.
// Source: odoo-old/addons/website_crm_partner_assign/controllers/main.py
//   WebsiteAccount.get_domain_my_lead        :24-28
//   WebsiteAccount.get_domain_my_opp         :30-34
//   WebsiteAccount._prepare_portal_counter_values :36-41
//   portal_my_leads searchbar and date domain :49-61
//   portal_my_opportunities filters, sortings, date domain :94-127
//   portal_my_lead type guard                :155-159
//   portal_my_opportunity type guard and values :161-176
// Requests, rendering, searches and pagination stay in the caller.

import type { Domain, DomainExpression, DomainLeaf } from './domain';

/** `get_domain_my_lead` (main.py:24-28). */
export function myLeadDomain(commercialPartnerId: bigint): Domain {
  return [
    ['partner_assigned_id', 'child_of', commercialPartnerId],
    ['type', '=', 'lead'],
  ];
}

/** `get_domain_my_opp` (main.py:30-34). */
export function myOpportunityDomain(commercialPartnerId: bigint): Domain {
  return [
    ['partner_assigned_id', 'child_of', commercialPartnerId],
    ['type', '=', 'opportunity'],
  ];
}

export interface PortalCounterValues {
  readonly model: 'crm.lead';
  readonly domain: Domain;
  readonly access: 'read';
}

/**
 * `_prepare_portal_counter_values` (main.py:36-41): the lead and opportunity
 * counters map to crm.lead domains; null means the parent implementation is
 * kept. `request.env.user.commercial_partner_id.id` is the caller's input.
 */
export function preparePortalCounterValues(
  counter: string,
  commercialPartnerId: bigint,
): PortalCounterValues | null {
  if (counter === 'lead_count') {
    return { model: 'crm.lead', domain: myLeadDomain(commercialPartnerId), access: 'read' };
  }
  if (counter === 'opp_count') {
    return {
      model: 'crm.lead',
      domain: myOpportunityDomain(commercialPartnerId),
      access: 'read',
    };
  }
  return null;
}

export interface SearchbarSorting {
  readonly label: string;
  readonly order: string;
}

/** Sortings of the leads page (main.py:49-53). */
export const PORTAL_LEADS_SORTINGS: Readonly<Record<string, SearchbarSorting>> = Object.freeze({
  date: Object.freeze({ label: 'Newest', order: 'create_date desc' }),
  name: Object.freeze({ label: 'Name', order: 'name' }),
  contact_name: Object.freeze({ label: 'Contact Name', order: 'contact_name' }),
});

/** Sortings of the opportunities page (main.py:106-113). */
export const PORTAL_OPPORTUNITIES_SORTINGS: Readonly<Record<string, SearchbarSorting>> =
  Object.freeze({
    date: Object.freeze({ label: 'Newest', order: 'create_date desc' }),
    name: Object.freeze({ label: 'Name', order: 'name' }),
    contact_name: Object.freeze({ label: 'Contact Name', order: 'contact_name' }),
    revenue: Object.freeze({ label: 'Expected Revenue', order: 'expected_revenue desc' }),
    probability: Object.freeze({ label: 'Probability', order: 'probability desc' }),
    stage: Object.freeze({ label: 'Stage', order: 'stage_id' }),
  });

export interface ResolvedSorting {
  readonly sortby: string;
  readonly order: string;
}

/**
 * The `sortby` resolution of both pages (main.py:55-58, :115-118): the
 * default is 'date' and an unknown key is an error, like Odoo's KeyError.
 */
export function resolveSorting(
  sortings: Readonly<Record<string, SearchbarSorting>>,
  sortby: string | null,
  fallback = 'date',
): ResolvedSorting {
  const key = sortby || fallback;
  const entry = sortings[key];
  if (!entry) {
    throw new RangeError(`unknown sorting: ${key}`);
  }
  return { sortby: key, order: entry.order };
}

export interface OpportunityFilterInput {
  /** `fields.Date.context_today(user)`, as yyyy-mm-dd. */
  readonly today: string;
  readonly userId: bigint;
}

export interface ResolvedOpportunityFilter {
  readonly filterby: string;
  readonly label: string;
  readonly domain: Domain;
  readonly useArchived: boolean;
}

/**
 * `searchbar_filters` of the opportunities page (main.py:94-104, :119-124):
 * the default is 'all', 'lost' also searches archived records, and an
 * unknown key is an error.
 */
export function resolveOpportunityFilter(
  filterby: string | null,
  input: OpportunityFilterInput,
): ResolvedOpportunityFilter {
  const key = filterby || 'all';
  switch (key) {
    case 'all':
      return { filterby: key, label: 'Active', domain: [], useArchived: false };
    case 'no_activities':
      return {
        filterby: key,
        label: 'No Activities',
        domain: [
          ['activity_ids', 'not any', [['user_id', '=', input.userId]]],
          ['stage_id.is_won', '=', false],
        ],
        useArchived: false,
      };
    case 'overdue':
      return {
        filterby: key,
        label: 'Late Activities',
        domain: [['activity_date_deadline', '<', input.today]],
        useArchived: false,
      };
    case 'today':
      return {
        filterby: key,
        label: 'Today Activities',
        domain: [['activity_date_deadline', '=', input.today]],
        useArchived: false,
      };
    case 'future':
      return {
        filterby: key,
        label: 'Future Activities',
        domain: [['activity_date_deadline', '>', input.today]],
        useArchived: false,
      };
    case 'won':
      return {
        filterby: key,
        label: 'Won',
        domain: [['won_status', '=', 'won']],
        useArchived: false,
      };
    case 'lost':
      return {
        filterby: key,
        label: 'Lost',
        domain: [['won_status', '=', 'lost']],
        useArchived: true,
      };
    default:
      throw new RangeError(`unknown filterby: ${key}`);
  }
}

/**
 * The date window of both listings (main.py:60-61, :126-127): only applied
 * when both bounds are given, creation strictly after the start and up to the
 * end.
 */
export function buildCreateDateDomain(dateBegin: string | null, dateEnd: string | null): Domain {
  if (!dateBegin || !dateEnd) {
    return [];
  }
  return [
    ['create_date', '>', dateBegin],
    ['create_date', '<=', dateEnd],
  ];
}

/** The stages order of the opportunity page (main.py:172). */
export const OPPORTUNITY_STAGES_ORDER = 'sequence desc, name desc, id desc';

/**
 * The stage search domain of the opportunity page (main.py:170-172): not won,
 * and either shared or belonging to the lead's team.
 */
export function opportunityStagesDomain(teamId: bigint | null): Domain {
  return [['is_won', '!=', true], '|', ['team_ids', '=', false], ['team_ids', 'in', teamId]];
}

/** The activity type search domain of the opportunity page (main.py:173). */
export function activityTypesDomain(resModel: string): Domain {
  return ['|', ['res_model', '=', resModel], ['res_model', '=', false]];
}

/**
 * The route type guards (main.py:155-159, :161-164): a lead page only renders
 * a lead, an opportunity page only an opportunity; otherwise NotFound.
 */
export function isPortalRecordType(recordType: string, expectedType: string): boolean {
  return recordType === expectedType;
}

/** A filter domain appended to another one, as Odoo's `domain += [...]`. */
export function appendDomain(base: Domain, extra: Domain): DomainExpression[] {
  return [...base, ...extra];
}

/** A leaf used by callers that build their own domains. */
export type PortalDomainLeaf = DomainLeaf;
