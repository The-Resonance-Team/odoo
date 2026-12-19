import { describe, expect, test } from 'bun:test';

import {
  getLeadGroupingWithSaleOrders,
  registrationSaleOrderIds,
  type LeadGroupingEntry,
  type RelatedLead,
  type SaleOrderRegistration,
} from '../index';

// Odoo 20 source: odoo-old/addons/event_crm_sale/models/event_registration.py.

type TestRegistration = SaleOrderRegistration;

function registration(
  id: bigint,
  options: {
    eventId?: bigint;
    createDate?: string | null;
    saleOrderId?: bigint | null;
  } = {},
): TestRegistration {
  return {
    id,
    eventId: options.eventId ?? 1n,
    createDate: options.createDate ?? '2026-01-01 10:00:00',
    saleOrderId: options.saleOrderId ?? null,
  };
}

function newRegs(
  ruleId: bigint,
  registrations: readonly TestRegistration[],
): { ruleId: bigint; registrations: readonly TestRegistration[] } {
  return { ruleId, registrations };
}

function lead(id: bigint, eventLeadRuleId: bigint, saleOrderIds: readonly bigint[]): RelatedLead {
  return { id, eventLeadRuleId, saleOrderIds };
}

function groupsOf(
  grouping: Map<bigint, readonly LeadGroupingEntry<TestRegistration>[]>,
  ruleId: bigint,
): readonly LeadGroupingEntry<TestRegistration>[] {
  return grouping.get(ruleId) ?? [];
}

describe('sale-order grouping (event_registration.py:32-47)', () => {
  test('the Odoo double event match makes one sale-order group, then one lead per event', () => {
    // test_event_crm_flow.py:11-45 (test_lead_generation_double_event_match):
    // three registrations of one sale order, two events, two tickets of the
    // first event. The sale order groups them once; the lead creation then
    // splits the group per event and creates two leads.
    const event0 = 1n;
    const event1 = 2n;
    const registrations = [
      registration(1n, { eventId: event0, createDate: '2026-01-01 09:00:00', saleOrderId: 10n }),
      registration(2n, { eventId: event0, createDate: '2026-01-01 09:00:01', saleOrderId: 10n }),
      registration(3n, { eventId: event1, createDate: '2026-01-01 09:00:02', saleOrderId: 10n }),
    ];

    const grouping = getLeadGroupingWithSaleOrders({
      registrations,
      rules: [{ id: 5n }],
      ruleToNewRegs: [newRegs(5n, registrations)],
      relatedLeads: [],
    });

    const groups = groupsOf(grouping, 5n);
    expect(groups).toHaveLength(1);
    expect(groups[0].groupKey).toEqual({ kind: 'sale_order', saleOrderId: 10n });
    expect(groups[0].existingLeadIds).toEqual([]);
    expect(groups[0].registrations.map((reg) => reg.id)).toEqual([1n, 2n, 3n]);

    // _run_on_registrations groups the group by event before creating a lead.
    const eventIds = [...new Set(groups[0].registrations.map((reg) => reg.eventId))];
    expect(eventIds).toEqual([event0, event1]);
  });

  test('each sale order is a group, in first-seen order, registrations sorted by id', () => {
    const registrations = [
      registration(4n, { saleOrderId: 11n }),
      registration(2n, { saleOrderId: 10n }),
      registration(1n, { saleOrderId: 11n }),
    ];

    const groups = groupsOf(
      getLeadGroupingWithSaleOrders({
        registrations,
        rules: [{ id: 5n }],
        ruleToNewRegs: [newRegs(5n, registrations)],
        relatedLeads: [],
      }),
      5n,
    );

    // rule_new_regs & so_registrations keeps the rule set order (4, 2, 1),
    // so sale order 11 is seen first; the OR re-sorts each group by id.
    expect(groups.map((group) => group.groupKey)).toEqual([
      { kind: 'sale_order', saleOrderId: 11n },
      { kind: 'sale_order', saleOrderId: 10n },
    ]);
    expect(groups.map((group) => group.registrations.map((reg) => reg.id))).toEqual([
      [1n, 4n],
      [2n],
    ]);
  });

  test('only the registrations of the rule are grouped', () => {
    const registrations = [
      registration(1n, { saleOrderId: 10n }),
      registration(2n, { saleOrderId: 10n }),
    ];

    const groups = groupsOf(
      getLeadGroupingWithSaleOrders({
        registrations,
        rules: [{ id: 5n }],
        ruleToNewRegs: [newRegs(5n, [registrations[0]])],
        relatedLeads: [],
      }),
      5n,
    );

    expect(groups).toHaveLength(1);
    expect(groups[0].registrations.map((reg) => reg.id)).toEqual([1n]);
  });

  test('a rule without sale-order registrations keeps only the base groups', () => {
    const registrations = [registration(1n)];
    const grouping = getLeadGroupingWithSaleOrders({
      registrations,
      rules: [{ id: 5n }, { id: 6n }],
      ruleToNewRegs: [newRegs(5n, registrations), newRegs(6n, registrations)],
      relatedLeads: [],
    });

    expect(groupsOf(grouping, 6n).every((group) => group.groupKey.kind === 'event')).toBe(true);
  });

  test('no rule gives an empty result', () => {
    const grouping = getLeadGroupingWithSaleOrders({
      registrations: [registration(1n, { saleOrderId: 10n })],
      rules: [],
      ruleToNewRegs: [],
      relatedLeads: [],
    });

    expect(grouping.size).toBe(0);
  });
});

describe('base event grouping (event_registration.py:19-20)', () => {
  test('registrations without a sale order keep the event and create-date groups', () => {
    const registrations = [
      registration(2n, { eventId: 1n, createDate: 'd1' }),
      registration(1n, { eventId: 1n, createDate: 'd2' }),
      registration(3n, { eventId: 2n, createDate: 'd1' }),
    ];

    const groups = groupsOf(
      getLeadGroupingWithSaleOrders({
        registrations,
        rules: [{ id: 5n }],
        ruleToNewRegs: [newRegs(5n, registrations)],
        relatedLeads: [],
      }),
      5n,
    );

    expect(groups.map((group) => group.groupKey)).toEqual([
      { kind: 'event', createDate: 'd1', eventId: 1n },
      { kind: 'event', createDate: 'd2', eventId: 1n },
      { kind: 'event', createDate: 'd1', eventId: 2n },
    ]);
    expect(groups.map((group) => group.registrations.map((reg) => reg.id))).toEqual([
      [2n],
      [1n],
      [3n],
    ]);
  });

  test('the base groups come before the sale-order groups', () => {
    const registrations = [registration(1n), registration(2n, { saleOrderId: 10n })];

    const groups = groupsOf(
      getLeadGroupingWithSaleOrders({
        registrations,
        rules: [{ id: 5n }],
        ruleToNewRegs: [newRegs(5n, registrations)],
        relatedLeads: [],
      }),
      5n,
    );

    expect(groups.map((group) => group.groupKey.kind)).toEqual(['event', 'sale_order']);
  });

  test('every registration with a sale order leaves no event groups', () => {
    const registrations = [registration(1n, { saleOrderId: 10n })];

    const groups = groupsOf(
      getLeadGroupingWithSaleOrders({
        registrations,
        rules: [{ id: 5n }],
        ruleToNewRegs: [newRegs(5n, registrations)],
        relatedLeads: [],
      }),
      5n,
    );

    expect(groups.map((group) => group.groupKey.kind)).toEqual(['sale_order']);
  });
});

describe('existing lead matching (event_registration.py:44)', () => {
  test('a lead matches when its registrations target exactly the sale order', () => {
    const registrations = [registration(1n, { saleOrderId: 10n })];
    const relatedLeads = [
      lead(100n, 5n, [10n]),
      lead(101n, 5n, [10n, 11n]), // recordset equality: two sale orders never match
      lead(102n, 5n, []), // no linked sale order
      lead(103n, 6n, [10n]), // another rule
      lead(104n, 5n, [11n]), // another sale order
      lead(105n, 5n, [10n]),
    ];

    const groups = groupsOf(
      getLeadGroupingWithSaleOrders({
        registrations,
        rules: [{ id: 5n }],
        ruleToNewRegs: [newRegs(5n, registrations)],
        relatedLeads,
      }),
      5n,
    );

    expect(groups).toHaveLength(1);
    expect(groups[0].existingLeadIds).toEqual([100n, 105n]);
  });

  test('the same sale order matches leads per rule', () => {
    const registrations = [registration(1n, { saleOrderId: 10n })];
    const relatedLeads = [lead(100n, 5n, [10n]), lead(101n, 6n, [10n])];

    const grouping = getLeadGroupingWithSaleOrders({
      registrations,
      rules: [{ id: 5n }, { id: 6n }],
      ruleToNewRegs: [newRegs(5n, registrations), newRegs(6n, registrations)],
      relatedLeads,
    });

    expect(groupsOf(grouping, 5n)[0].existingLeadIds).toEqual([100n]);
    expect(groupsOf(grouping, 6n)[0].existingLeadIds).toEqual([101n]);
  });
});

describe('registrationSaleOrderIds (event_registration.py:44)', () => {
  const saleOrderByRegistrationId = new Map<bigint, bigint | null>([
    [1n, 10n],
    [2n, null],
    [3n, 11n],
    [4n, 10n],
  ]);

  test('distinct sale orders in registration order, unset links dropped', () => {
    expect(registrationSaleOrderIds([1n, 2n, 3n, 4n], saleOrderByRegistrationId)).toEqual([
      10n,
      11n,
    ]);
  });

  test('a registration missing from the map counts as unset', () => {
    expect(registrationSaleOrderIds([9n], saleOrderByRegistrationId)).toEqual([]);
  });
});
