import { describe, expect, test } from 'bun:test';
import {
  computeAliasDomainId,
  computeHasDomain,
  computeSourceAliasName,
  getSourceAliasDefaults,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment/models/hr_recruitment_source.py
//   _compute_has_domain :21-27, create_alias :29-49 (defaults :33-39,
//   domain :40, name :42), create_and_get_alias :51-54, unlink :56-61.
// Odoo case: tests/test_recruitment.py:617-629 test_create_and_get_alias_for_source.

describe('computeHasDomain (_compute_has_domain, :21-27)', () => {
  test('an alias uses its own domain', () => {
    expect(computeHasDomain({ hasAlias: true, aliasDomainId: 3n })).toBe(true);
    expect(computeHasDomain({ hasAlias: true, aliasDomainId: null })).toBe(false);
  });

  test('an alias without a domain ignores the company domains', () => {
    expect(
      computeHasDomain({
        hasAlias: true,
        aliasDomainId: null,
        jobCompanyAliasDomainId: 4n,
        companyAliasDomainId: 5n,
      }),
    ).toBe(false);
  });

  test('without an alias the job company domain is used', () => {
    expect(
      computeHasDomain({
        hasAlias: false,
        jobCompanyAliasDomainId: 4n,
        companyAliasDomainId: null,
      }),
    ).toBe(true);
  });

  test('without an alias the current company domain is the fallback', () => {
    expect(
      computeHasDomain({
        hasAlias: false,
        jobCompanyAliasDomainId: null,
        companyAliasDomainId: 5n,
      }),
    ).toBe(true);
  });

  test('without any domain there is none', () => {
    expect(computeHasDomain({ hasAlias: false })).toBe(false);
  });
});

describe('computeSourceAliasName (create_alias name, :42)', () => {
  test('the job alias name is preferred', () => {
    expect(
      computeSourceAliasName({
        jobAliasName: 'dev-job',
        jobName: 'Developer',
        sourceName: 'LinkedIn',
      }),
    ).toBe('dev-job+LinkedIn');
  });

  test('the job name is the fallback (test_recruitment.py:617-629)', () => {
    expect(
      computeSourceAliasName({ jobAliasName: null, jobName: 'Developer', sourceName: 'LinkedIn' }),
    ).toBe('Developer+LinkedIn');
    expect(
      computeSourceAliasName({ jobAliasName: '', jobName: 'Developer', sourceName: 'LinkedIn' }),
    ).toBe('Developer+LinkedIn');
  });
});

describe('getSourceAliasDefaults (create_alias defaults, :33-39)', () => {
  test('the applicant values carry the four ids', () => {
    expect(
      getSourceAliasDefaults({ jobId: 1n, campaignId: 2n, mediumId: 3n, sourceId: 4n }),
    ).toEqual({ jobId: 1n, campaignId: 2n, mediumId: 3n, sourceId: 4n });
  });
});

describe('computeAliasDomainId (create_alias domain, :40)', () => {
  test('the job company domain wins over the current company', () => {
    expect(computeAliasDomainId({ jobCompanyAliasDomainId: 4n, companyAliasDomainId: 5n })).toBe(
      4n,
    );
  });

  test('the current company domain is the fallback', () => {
    expect(computeAliasDomainId({ jobCompanyAliasDomainId: null, companyAliasDomainId: 5n })).toBe(
      5n,
    );
  });
});
