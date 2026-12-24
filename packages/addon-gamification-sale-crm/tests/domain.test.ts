// Odoo 20 source: the domain values of gamification_sale_crm's data records
// (odoo-old/addons/gamification_sale_crm/data/gamification_sale_crm_data.xml,
// pinned 67611077d3ee). matchesDomain ports the prefix notation and the
// operators those domains use.
import { describe, expect, test } from 'bun:test';

import { matchesDomain, type DomainRecord } from '../index';

const lead: DomainRecord = { type: 'lead' };
const opportunity: DomainRecord = { type: 'opportunity' };
const other: DomainRecord = { type: 'other' };

describe('matchesDomain', () => {
  test('an empty domain matches every record', () => {
    expect(matchesDomain([], lead)).toBe(true);
    expect(matchesDomain([], {})).toBe(true);
  });

  test("'=' compares one field for equality", () => {
    expect(matchesDomain([['type', '=', 'lead']], lead)).toBe(true);
    expect(matchesDomain([['type', '=', 'lead']], opportunity)).toBe(false);
    expect(matchesDomain([['type', '=', 'lead']], {})).toBe(false);
  });

  test("'!=' excludes the value and a NULL field", () => {
    const domain = [['state', '!=', 'cancel']] as const;
    expect(matchesDomain(domain, { state: 'posted' })).toBe(true);
    expect(matchesDomain(domain, { state: 'cancel' })).toBe(false);
    expect(matchesDomain(domain, { state: null })).toBe(false);
    expect(matchesDomain(domain, {})).toBe(false);
  });

  test("'in' matches a listed value only", () => {
    const domain = [['payment_state', 'in', ['paid', 'in_payment']]] as const;
    expect(matchesDomain(domain, { payment_state: 'paid' })).toBe(true);
    expect(matchesDomain(domain, { payment_state: 'in_payment' })).toBe(true);
    expect(matchesDomain(domain, { payment_state: 'not_paid' })).toBe(false);
    expect(matchesDomain(domain, { payment_state: null })).toBe(false);
  });

  test("'not in' excludes the listed values and a NULL field", () => {
    const domain = [['state', 'not in', ['draft', 'sent', 'cancel']]] as const;
    expect(matchesDomain(domain, { state: 'sale' })).toBe(true);
    expect(matchesDomain(domain, { state: 'done' })).toBe(true);
    expect(matchesDomain(domain, { state: 'draft' })).toBe(false);
    expect(matchesDomain(domain, { state: 'cancel' })).toBe(false);
    expect(matchesDomain(domain, { state: null })).toBe(false);
  });

  test("'|' is the OR of the next two operands", () => {
    const domain = ['|', ['type', '=', 'lead'], ['type', '=', 'opportunity']] as const;
    expect(matchesDomain(domain, lead)).toBe(true);
    expect(matchesDomain(domain, opportunity)).toBe(true);
    expect(matchesDomain(domain, other)).toBe(false);
  });

  test('adjacent terms are implicitly ANDed', () => {
    const domain = [
      ['state', '=', 'posted'],
      ['move_type', '=', 'out_invoice'],
    ] as const;
    expect(matchesDomain(domain, { state: 'posted', move_type: 'out_invoice' })).toBe(true);
    expect(matchesDomain(domain, { state: 'draft', move_type: 'out_invoice' })).toBe(false);
  });

  test("'&' and '!' are supported", () => {
    const domain = ['&', ['state', '=', 'posted'], '!', ['move_type', '=', 'out_refund']] as const;
    expect(matchesDomain(domain, { state: 'posted', move_type: 'out_invoice' })).toBe(true);
    expect(matchesDomain(domain, { state: 'posted', move_type: 'out_refund' })).toBe(false);
    expect(matchesDomain(domain, { state: 'draft', move_type: 'out_invoice' })).toBe(false);
  });

  test('a trailing term after an OR group is ANDed with it: (A or B) and C', () => {
    const domain = [
      '|',
      ['state', '=', 'posted'],
      ['state', '=', 'draft'],
      ['move_type', '=', 'out_invoice'],
    ] as const;
    expect(matchesDomain(domain, { state: 'posted', move_type: 'out_invoice' })).toBe(true);
    expect(matchesDomain(domain, { state: 'draft', move_type: 'out_invoice' })).toBe(true);
    expect(matchesDomain(domain, { state: 'posted', move_type: 'out_refund' })).toBe(false);
  });

  test('two OR groups are ANDed: (A or B) and (C or D)', () => {
    const domain = [
      '|',
      ['state', '=', 'posted'],
      ['state', '=', 'draft'],
      '|',
      ['move_type', '=', 'out_invoice'],
      ['move_type', '=', 'out_refund'],
    ] as const;
    expect(matchesDomain(domain, { state: 'posted', move_type: 'out_refund' })).toBe(true);
    expect(matchesDomain(domain, { state: 'draft', move_type: 'out_invoice' })).toBe(true);
    expect(matchesDomain(domain, { state: 'posted', move_type: 'entry' })).toBe(false);
  });

  test('a numeric list value matches, for the challenge group domain', () => {
    const domain = [['all_group_ids', 'in', [42]]] as const;
    expect(matchesDomain(domain, { all_group_ids: [42] })).toBe(true);
    expect(matchesDomain(domain, { all_group_ids: [7] })).toBe(false);
  });

  test('a malformed domain throws instead of silently matching', () => {
    expect(() => matchesDomain(['|', ['type', '=', 'lead']], lead)).toThrow(
      'matchesDomain: missing operand',
    );
  });
});
