import { describe, expect, test } from 'bun:test';

import {
  parseCdarDate,
  parseCdarDateTime,
  parseCdarDateTimeNode,
  formatFlowDate,
  PdpPeriodicity,
  getPeriodFlowProperties,
} from '../index';

describe('CDAR date parsing (cdar.py:4-26)', () => {
  test('date and date-time formats', () => {
    expect(parseCdarDate('20241205')).toBe('2024-12-05');
    expect(parseCdarDate('20240230')).toBeNull();
    expect(parseCdarDate('2024-12-05')).toBeNull();
    expect(parseCdarDate(null)).toBeNull();
    expect(parseCdarDateTime('20241205123456')).toBe('2024-12-05T12:34:56');
    expect(parseCdarDateTime('20241205')).toBeNull();
    expect(parseCdarDateTime('20241205256000')).toBeNull();
  });

  test('format 102 is a date at noon, 204 and the default are date-times', () => {
    expect(parseCdarDateTimeNode('20241205', '102')).toBe('2024-12-05T12:00:00');
    expect(parseCdarDateTimeNode('20241205123456', '204')).toBe('2024-12-05T12:34:56');
    expect(parseCdarDateTimeNode('20241205123456', undefined)).toBe('2024-12-05T12:34:56');
    expect(parseCdarDateTimeNode('20241205', undefined)).toBeNull();
    expect(parseCdarDateTimeNode(null, '204')).toBeNull();
    expect(parseCdarDateTimeNode('garbage', '204')).toBeNull();
  });
});

describe('Flow 10 date format (pdp_flow_xml_builder.py:700-705)', () => {
  test('formatFlowDate is YYYYMMDD', () => {
    expect(formatFlowDate('2025-09-01')).toBe('20250901');
    expect(formatFlowDate('2025-12-31')).toBe('20251231');
  });
});

describe('reporting periods (pdp_flow.py:411-497)', () => {
  const properties = (
    periodicity: PdpPeriodicity,
    date: string,
    reportType: 'transaction' | 'payment',
  ) => getPeriodFlowProperties({ periodicity, date, reportType });

  test('normal monthly transactions follow decades and their due dates', () => {
    expect(properties('normal_monthly', '2025-09-05', 'transaction')).toEqual({
      periodStart: '2025-09-01',
      periodEnd: '2025-09-10',
      duePeriodStart: '2025-09-20',
      duePeriodEnd: '2025-09-20',
    });
    expect(properties('normal_monthly', '2025-09-15', 'transaction')).toEqual({
      periodStart: '2025-09-11',
      periodEnd: '2025-09-20',
      duePeriodStart: '2025-09-30',
      duePeriodEnd: '2025-09-30',
    });
    expect(properties('normal_monthly', '2025-09-25', 'transaction')).toEqual({
      periodStart: '2025-09-21',
      periodEnd: '2025-09-30',
      duePeriodStart: '2025-10-10',
      duePeriodEnd: '2025-10-10',
    });
  });

  test('normal monthly payments are monthly, due on the next 10th', () => {
    expect(properties('normal_monthly', '2025-09-15', 'payment')).toEqual({
      periodStart: '2025-09-01',
      periodEnd: '2025-09-30',
      duePeriodStart: '2025-10-10',
      duePeriodEnd: '2025-10-10',
    });
  });

  test('December rolls into the next year', () => {
    expect(properties('normal_monthly', '2025-12-25', 'transaction')).toEqual({
      periodStart: '2025-12-21',
      periodEnd: '2025-12-31',
      duePeriodStart: '2026-01-10',
      duePeriodEnd: '2026-01-10',
    });
    expect(properties('simplified_monthly', '2025-12-05', 'transaction')).toEqual({
      periodStart: '2025-12-01',
      periodEnd: '2025-12-31',
      duePeriodStart: '2026-01-25',
      duePeriodEnd: '2026-01-30',
    });
  });

  test('normal quarterly reports monthly with the next-10th due date', () => {
    expect(properties('normal_quarterly', '2025-09-15', 'transaction')).toEqual({
      periodStart: '2025-09-01',
      periodEnd: '2025-09-30',
      duePeriodStart: '2025-10-10',
      duePeriodEnd: '2025-10-10',
    });
  });

  test('simplified monthly uses the 25th-to-30th window of the next month', () => {
    expect(properties('simplified_monthly', '2025-09-15', 'transaction')).toEqual({
      periodStart: '2025-09-01',
      periodEnd: '2025-09-30',
      duePeriodStart: '2025-10-25',
      duePeriodEnd: '2025-10-30',
    });
    // February clamps the window end to the month length.
    expect(properties('simplified_monthly', '2025-01-10', 'payment')).toEqual({
      periodStart: '2025-01-01',
      periodEnd: '2025-01-31',
      duePeriodStart: '2025-02-25',
      duePeriodEnd: '2025-02-28',
    });
  });

  test('simplified bimonthly pairs odd months and reports after the pair', () => {
    expect(properties('simplified_bimonthly', '2025-09-15', 'transaction')).toEqual({
      periodStart: '2025-09-01',
      periodEnd: '2025-10-31',
      duePeriodStart: '2025-11-25',
      duePeriodEnd: '2025-11-30',
    });
    expect(properties('simplified_bimonthly', '2025-12-15', 'payment')).toEqual({
      periodStart: '2025-11-01',
      periodEnd: '2025-12-31',
      duePeriodStart: '2026-01-25',
      duePeriodEnd: '2026-01-30',
    });
    expect(properties('simplified_bimonthly', '2025-01-01', 'payment')).toEqual({
      periodStart: '2025-01-01',
      periodEnd: '2025-02-28',
      duePeriodStart: '2025-03-25',
      duePeriodEnd: '2025-03-30',
    });
  });

  test('February end of month is respected', () => {
    expect(properties('normal_monthly', '2024-02-15', 'transaction')).toEqual({
      periodStart: '2024-02-11',
      periodEnd: '2024-02-20',
      duePeriodStart: '2024-02-29',
      duePeriodEnd: '2024-02-29',
    });
  });
});
