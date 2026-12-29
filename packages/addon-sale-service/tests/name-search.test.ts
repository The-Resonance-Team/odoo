// Odoo 20 source: odoo-old/addons/sale_service/models/sale_order_line.py
// (pinned 67611077d3ee), name_search.
import { describe, expect, test } from 'bun:test';

import type { DomainLeaf } from '../index';

import {
  planServiceLineNameSearch,
  SERVICE_NAME_SEARCH_FIELDS,
  SERVICE_NAME_SEARCH_ORDER,
} from '../index';

const serviceDomain: readonly DomainLeaf[] = [['is_service', '=', true]];

describe('planServiceLineNameSearch (name_search, :81-91)', () => {
  test('the is_service domain, ilike and a limit take the optimized branch', () => {
    expect(planServiceLineNameSearch({ domain: serviceDomain })).toEqual({
      domain: [
        ['display_name', 'ilike', ''],
        ['is_service', '=', true],
      ],
      fields: ['display_name'],
      limit: 100,
      order: 'order_id.id DESC, sequence, id',
    });
  });

  test('like is accepted and the name and limit are carried', () => {
    expect(
      planServiceLineNameSearch({
        name: 'Consulting',
        domain: serviceDomain,
        operator: 'like',
        limit: 5,
      }),
    ).toEqual({
      domain: [
        ['display_name', 'like', 'Consulting'],
        ['is_service', '=', true],
      ],
      fields: ['display_name'],
      limit: 5,
      order: 'order_id.id DESC, sequence, id',
    });
  });

  test('the incoming leaves are kept after the display_name leaf', () => {
    const plan = planServiceLineNameSearch({
      domain: [
        ['state', 'in', ['draft', 'sale']],
        ['is_service', '=', true],
      ],
    });
    expect(plan?.domain).toEqual([
      ['display_name', 'ilike', ''],
      ['state', 'in', ['draft', 'sale']],
      ['is_service', '=', true],
    ]);
  });

  test('an empty or absent domain falls back', () => {
    expect(planServiceLineNameSearch({ domain: [] })).toBeNull();
    expect(planServiceLineNameSearch()).toBeNull();
    expect(planServiceLineNameSearch({ domain: null })).toBeNull();
  });

  test('a domain without the is_service leaf falls back', () => {
    expect(planServiceLineNameSearch({ domain: [['state', '=', 'sale']] })).toBeNull();
  });

  test('the leaf must be exactly is_service = true', () => {
    expect(planServiceLineNameSearch({ domain: [['is_service', '=', false]] })).toBeNull();
    expect(planServiceLineNameSearch({ domain: [['is_service', 'in', [true]]] })).toBeNull();
  });

  test('an unsupported operator falls back', () => {
    expect(planServiceLineNameSearch({ domain: serviceDomain, operator: '=' })).toBeNull();
    expect(planServiceLineNameSearch({ domain: serviceDomain, operator: 'not ilike' })).toBeNull();
  });

  test('a null limit falls back, a zero limit is kept', () => {
    expect(planServiceLineNameSearch({ domain: serviceDomain, limit: null })).toBeNull();
    expect(planServiceLineNameSearch({ domain: serviceDomain, limit: 0 })?.limit).toBe(0);
  });

  test('the order and fields are the fixed service search values', () => {
    expect(SERVICE_NAME_SEARCH_ORDER).toBe('order_id.id DESC, sequence, id');
    expect(SERVICE_NAME_SEARCH_FIELDS).toEqual(['display_name']);
  });
});
