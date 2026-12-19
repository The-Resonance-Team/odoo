// Test fixtures transcribed from the Odoo 20 event_crm tests
// (odoo-old/addons/event_crm/tests/common.py and test_event_crm_flow.py).
import type { Domain, DomainLeaf } from '@odoo/addon-mail';
import type { RegistrationState } from '@odoo/addon-event';

import type {
  ContactPartner,
  FilterRegistration,
  GroupingRegistration,
  LeadValueRegistration,
  RuleLeadPlan,
} from '../index';

export const PUBLIC_PARTNER_ID = 99n;
export const EVENT_ID = 1n;
export const EVENT_NAME = 'TestEvent';
export const EVENT_COMPANY_ID = 10n;
export const EVENT_TYPE_ID = 100n;

export function makePartner(overrides: Partial<ContactPartner> = {}): ContactPartner {
  return {
    id: 20n,
    name: 'Constantin',
    isCompany: false,
    parentName: null,
    email: 'constantin@test.example.com',
    emailNormalized: 'constantin@test.example.com',
    phone: '0485112233',
    function: null,
    website: null,
    lang: null,
    langId: null,
    street: null,
    street2: null,
    city: null,
    zip: null,
    stateId: null,
    countryId: 21n,
    ...overrides,
  };
}

export interface TestRegistration
  extends LeadValueRegistration, GroupingRegistration, Omit<FilterRegistration, 'eventId'> {
  readonly state: RegistrationState;
}

export function makeRegistration(
  overrides: Partial<TestRegistration> & { readonly id: bigint },
): TestRegistration {
  return {
    name: `My Customer ${overrides.id}`,
    email: `email.${overrides.id}@test.example.com`,
    phone: '0456000000',
    companyName: null,
    partner: null,
    eventName: EVENT_NAME,
    eventId: EVENT_ID,
    eventTypeId: EVENT_TYPE_ID,
    companyId: EVENT_COMPANY_ID,
    createDate: '2026-01-01 10:00:00',
    state: 'open',
    utmCampaignId: null,
    utmSourceId: null,
    utmMediumId: null,
    ...overrides,
  };
}

export function makeRule(overrides: Partial<RuleLeadPlan> & { readonly id: bigint }): RuleLeadPlan {
  return {
    companyId: null,
    eventId: null,
    eventTypeIds: [],
    eventRegistrationFilter: null,
    leadType: 'lead',
    leadUserId: null,
    leadSalesTeamId: null,
    leadTagIds: [],
    leadCreationBasis: 'attendee',
    ...overrides,
  };
}

/** A tiny prefix-notation domain evaluator for the operators the tests use. */
export function matchesDomain<T extends object>(record: T, domain: Domain): boolean {
  const values = record as Readonly<Record<string, unknown>>;
  let index = 0;
  const parse = (): boolean => {
    const token = domain[index];
    index += 1;
    if (token === '&' || token === '|') {
      const left = parse();
      const right = parse();
      return token === '&' ? left && right : left || right;
    }
    if (token === '!') {
      return !parse();
    }
    const [field, operator, value] = token as DomainLeaf;
    const fieldName = String(field);
    // Odoo domains name snake_case fields; the fixtures are camelCase.
    const camelCase = fieldName.replace(/_([a-z])/g, (_match, char: string) => char.toUpperCase());
    const actual = values[fieldName] ?? values[camelCase];
    switch (operator) {
      case '=':
        return (actual ?? false) === value || (value === false && !actual);
      case '!=':
        return (actual ?? false) !== value;
      case 'in':
        return Array.isArray(value) ? value.includes(actual) : actual === value;
      case 'not in':
        return Array.isArray(value) ? !value.includes(actual) : actual !== value;
      case 'ilike':
        return String(actual ?? '')
          .toLowerCase()
          .includes(String(value).toLowerCase());
      case 'not ilike':
        return !String(actual ?? '')
          .toLowerCase()
          .includes(String(value).toLowerCase());
      default:
        throw new Error(`unsupported test operator ${operator}`);
    }
  };
  return parse();
}
