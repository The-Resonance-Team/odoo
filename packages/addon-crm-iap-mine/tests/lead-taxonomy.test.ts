import { describe, expect, test } from 'bun:test';

import {
  computeIndustryDisplayName,
  computeRoleDisplayName,
  computeSeniorityDisplayName,
  INDUSTRY_DIVISION_NAME_UNIQUE_MESSAGE,
  INDUSTRY_NAME_UNIQUE_MESSAGE,
  ROLE_NAME_UNIQUE_MESSAGE,
  SENIORITY_NAME_UNIQUE_MESSAGE,
  uniqueNameViolation,
} from '../index';

describe('crm.iap.lead.industry (crm_iap_lead_industry.py)', () => {
  test('display name is the plain name unless formatted', () => {
    expect(
      computeIndustryDisplayName({
        name: 'Crop Farming',
        divisionName: 'Agriculture',
        formatted: false,
      }),
    ).toBe('Crop Farming');
    expect(computeIndustryDisplayName({ name: 'Crop Farming', divisionName: 'Agriculture' })).toBe(
      'Crop Farming',
    );
  });

  test('formatted display name shortens both parts and joins with tab/dashes', () => {
    expect(
      computeIndustryDisplayName({
        name: 'Crop Farming',
        divisionName: 'Agriculture',
        formatted: true,
      }),
    ).toBe('Crop Farming \t--Agriculture--');
    const longName = 'A very long industry name that will not fit in forty characters';
    const shortened = 'A very long industry name that will...';
    expect(
      computeIndustryDisplayName({ name: longName, divisionName: longName, formatted: true }),
    ).toBe(`${shortened} \t--${shortened}--`);
  });
});

describe('unique-name constraints', () => {
  test('each constraint message is returned when the name exists', () => {
    expect(
      uniqueNameViolation('Crop Farming', ['Crop Farming'], INDUSTRY_NAME_UNIQUE_MESSAGE),
    ).toBe(INDUSTRY_NAME_UNIQUE_MESSAGE);
    expect(
      uniqueNameViolation('Agriculture', [], INDUSTRY_DIVISION_NAME_UNIQUE_MESSAGE),
    ).toBeNull();
    expect(uniqueNameViolation('CEO', ['CEO'], ROLE_NAME_UNIQUE_MESSAGE)).toBe(
      ROLE_NAME_UNIQUE_MESSAGE,
    );
    expect(uniqueNameViolation('manager', ['manager'], SENIORITY_NAME_UNIQUE_MESSAGE)).toBe(
      SENIORITY_NAME_UNIQUE_MESSAGE,
    );
  });
});

describe('role and seniority display names', () => {
  test('underscores become spaces and words are title-cased', () => {
    expect(computeRoleDisplayName('customer_service')).toBe('Customer Service');
    expect(computeRoleDisplayName('CEO')).toBe('Ceo');
    expect(computeRoleDisplayName(null)).toBe('');
    expect(computeSeniorityDisplayName('head_of_marketing')).toBe('Head Of Marketing');
    expect(computeSeniorityDisplayName('director')).toBe('Director');
  });
});
