import { describe, expect, test } from 'bun:test';

import { prepareStatisticsEmailValues } from '../index';

const baseValues = {
  kpi_data: [{}, { existing: true }],
};

describe('prepareStatisticsEmailValues', () => {
  test('returns unchanged when no user', () => {
    const result = prepareStatisticsEmailValues({
      values: baseValues,
      hasUserId: false,
      hasCrmLeadReadAccess: true,
      crmLeadCount: 5,
    });
    expect(result).toEqual(baseValues);
  });

  test('returns unchanged without read access', () => {
    const result = prepareStatisticsEmailValues({
      values: baseValues,
      hasUserId: true,
      hasCrmLeadReadAccess: false,
      crmLeadCount: 5,
    });
    expect(result).toEqual(baseValues);
  });

  test('sets lead kpi when access', () => {
    const result = prepareStatisticsEmailValues({
      values: baseValues,
      hasUserId: true,
      hasCrmLeadReadAccess: true,
      crmLeadCount: 1234,
    });
    expect(result.kpi_data[1].kpi_col1).toEqual({ value: '1k', col_subtitle: 'LEADS' });
    expect(result.kpi_data[1].kpi_name).toBe('lead');
    expect(result.kpi_data[1].kpi_tip).toBeUndefined();
  });

  test('adds tip when count is zero', () => {
    const result = prepareStatisticsEmailValues({
      values: baseValues,
      hasUserId: true,
      hasCrmLeadReadAccess: true,
      crmLeadCount: 0,
    });
    expect(result.kpi_data[1].kpi_tip).toContain('Looking to turn your mailings into leads?');
    expect(result.kpi_data[1].kpi_tip).toContain('Learn More');
  });

  test('does not mutate input', () => {
    const values = { kpi_data: [{}, { existing: true }] };
    prepareStatisticsEmailValues({
      values,
      hasUserId: true,
      hasCrmLeadReadAccess: true,
      crmLeadCount: 5,
    });
    expect((values.kpi_data[1] as any).kpi_name).toBeUndefined();
  });
});
