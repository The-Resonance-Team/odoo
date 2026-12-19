import { describe, expect, test } from 'bun:test';

import type { JobPostingValues } from '../index';
import {
  buildPostalAddressJsonld,
  employmentTypeForContract,
  getJobJsonldDict,
  prepareJobPostingJsonld,
  toIsoDatetime,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_hr_recruitment/models/hr_job.py
// _prepare_jsonld_vals :173-236 and _get_jsonld_dict :238-247;
// addons/website/models/mixins.py :428-465 (PostalAddress and ISO datetime).

describe('toIsoDatetime (_to_iso_datetime, mixins.py:449-465)', () => {
  test('a date is serialized as-is', () => {
    expect(toIsoDatetime({ kind: 'date', value: '2024-05-01' })).toBe('2024-05-01');
  });

  test('a datetime is UTC with seconds precision', () => {
    expect(toIsoDatetime({ kind: 'datetime', value: new Date('2024-05-01T10:20:30.456Z') })).toBe(
      '2024-05-01T10:20:30+00:00',
    );
  });

  test('a falsy value gives null', () => {
    expect(toIsoDatetime(null)).toBeNull();
  });
});

describe('buildPostalAddressJsonld (_build_postaladdress_jsonld_vals, mixins.py:428-447)', () => {
  test('builds the filled fields, street and street2 joined', () => {
    expect(
      buildPostalAddressJsonld({
        street: '1 Main St',
        street2: 'Suite 2',
        city: 'Paris',
        zip: '75001',
        stateCode: 'IDF',
        countryCode: 'FR',
      }),
    ).toEqual({
      '@type': 'PostalAddress',
      streetAddress: '1 Main St, Suite 2',
      addressLocality: 'Paris',
      postalCode: '75001',
      addressRegion: 'IDF',
      addressCountry: 'FR',
    });
  });

  test('an empty address gives an empty dict', () => {
    expect(buildPostalAddressJsonld({})).toEqual({});
  });

  test('street2 alone is the street', () => {
    expect(buildPostalAddressJsonld({ street2: 'Suite 2' })).toEqual({
      '@type': 'PostalAddress',
      streetAddress: 'Suite 2',
    });
  });
});

describe('employmentTypeForContract (_prepare_jsonld_vals mapping, hr_job.py:199-213)', () => {
  test('the Odoo contract names map to schema.org values', () => {
    expect(employmentTypeForContract('Permanent')).toBe('FULL_TIME');
    expect(employmentTypeForContract('Temporary')).toBe('TEMPORARY');
    expect(employmentTypeForContract('Interim')).toBe('TEMPORARY');
    expect(employmentTypeForContract('Seasonal')).toBe('TEMPORARY');
    expect(employmentTypeForContract('Full-Time')).toBe('FULL_TIME');
    expect(employmentTypeForContract('Part-Time')).toBe('PART_TIME');
    expect(employmentTypeForContract('Intern')).toBe('INTERN');
    expect(employmentTypeForContract('Student')).toBe('INTERN');
    expect(employmentTypeForContract('Apprenticeship')).toBe('INTERN');
    expect(employmentTypeForContract('Thesis')).toBe('INTERN');
    expect(employmentTypeForContract('Statutory')).toBe('OTHER');
    expect(employmentTypeForContract('Employee')).toBe('FULL_TIME');
  });

  test('an unknown name is OTHER', () => {
    // .get(contract_type.name, 'OTHER')
    expect(employmentTypeForContract('Free lance')).toBe('OTHER');
    expect(employmentTypeForContract('constructor')).toBe('OTHER');
  });
});

describe('prepareJobPostingJsonld (_prepare_jsonld_vals, hr_job.py:173-236)', () => {
  const base: JobPostingValues = {
    jobId: 12n,
    name: 'Developer',
    websiteDescription: '<p>Join us</p>',
    descriptionText: 'Join us',
    baseUrl: 'https://example.com',
    jobUrl: 'https://example.com/jobs/developer',
    address: {
      street: '1 Main',
      city: 'Paris',
      zip: '75001',
      stateCode: 'IDF',
      countryCode: 'FR',
    },
    companyCountry: { code: 'FR', name: 'France' },
    publishedDate: { kind: 'date', value: '2024-05-01' },
    noOfRecruitment: 2,
    contractTypeName: 'Permanent',
    departmentName: 'R&D',
    departmentCompany: { id: 7n, name: 'ACME' },
  };

  test('the full local job schema', () => {
    expect(prepareJobPostingJsonld(base)).toEqual({
      '@type': 'JobPosting',
      '@id': 'https://example.com/jobs/developer/#jobposting',
      title: 'Developer',
      url: 'https://example.com/jobs/developer',
      description: 'Join us',
      directApply: true,
      hiringOrganization: { '@id': 'https://example.com/#organization' },
      datePosted: '2024-05-01',
      totalJobOpenings: 2,
      employmentType: 'FULL_TIME',
      occupationalCategory: 'R&D',
      identifier: { '@type': 'PropertyValue', name: 'ACME', value: '7-12' },
      jobLocation: {
        '@type': 'Place',
        address: {
          '@type': 'PostalAddress',
          streetAddress: '1 Main',
          addressLocality: 'Paris',
          postalCode: '75001',
          addressRegion: 'IDF',
          addressCountry: 'FR',
        },
      },
    });
  });

  test('a remote job advertises the company country', () => {
    // is_remote = not self.address_id
    const vals = prepareJobPostingJsonld({ ...base, address: null });
    expect(vals?.jobLocationType).toBe('TELECOMMUTE');
    expect(vals?.applicantLocationRequirements).toEqual({
      '@type': 'Country',
      name: 'France',
    });
    expect(vals).not.toHaveProperty('jobLocation');
  });

  test('a remote job without a company country has no resolvable location', () => {
    expect(prepareJobPostingJsonld({ ...base, address: null, companyCountry: null })).toBeNull();
  });

  test('an empty website description gives no schema', () => {
    expect(prepareJobPostingJsonld({ ...base, websiteDescription: null })).toBeNull();
    expect(prepareJobPostingJsonld({ ...base, websiteDescription: '' })).toBeNull();
  });

  test('the company country code fills a missing address country', () => {
    const vals = prepareJobPostingJsonld({
      ...base,
      address: { city: 'Paris' },
      companyCountry: { code: 'FR', name: 'France' },
    });
    expect(vals?.jobLocation).toEqual({
      '@type': 'Place',
      address: { '@type': 'PostalAddress', addressLocality: 'Paris', addressCountry: 'FR' },
    });
  });

  test('an address country is not overwritten', () => {
    const vals = prepareJobPostingJsonld({
      ...base,
      address: { countryCode: 'BE' },
      companyCountry: { code: 'FR', name: 'France' },
    });
    if (!vals) {
      throw new Error('expected JobPosting values');
    }
    const jobLocation = vals.jobLocation as { address: Record<string, string> };
    expect(jobLocation.address.addressCountry).toBe('BE');
  });

  test('an address with no filled field leaves a bare Place', () => {
    expect(prepareJobPostingJsonld({ ...base, address: {} })?.jobLocation).toEqual({
      '@type': 'Place',
    });
  });

  test('optional values are omitted when unset', () => {
    const vals = prepareJobPostingJsonld({
      ...base,
      publishedDate: null,
      noOfRecruitment: 0,
      contractTypeName: null,
      departmentName: null,
      departmentCompany: null,
    });
    expect(vals).not.toHaveProperty('datePosted');
    expect(vals).not.toHaveProperty('totalJobOpenings');
    expect(vals).not.toHaveProperty('employmentType');
    expect(vals).not.toHaveProperty('occupationalCategory');
    expect(vals).not.toHaveProperty('identifier');
  });
});

describe('getJobJsonldDict (_get_jsonld_dict, hr_job.py:238-247)', () => {
  const baseSchemas = [{ '@type': 'Organization' }];
  const jobVals = { '@type': 'JobPosting' };
  const collectionVals = { '@type': 'CollectionPage' };

  test('a detail page adds the job schema when it exists', () => {
    expect(
      getJobJsonldDict({
        isDetailPage: true,
        baseSchemas,
        jobVals,
        hasRecords: false,
        collectionVals,
      }),
    ).toEqual([{ '@type': 'Organization' }, jobVals]);
    expect(
      getJobJsonldDict({
        isDetailPage: true,
        baseSchemas,
        jobVals: null,
        hasRecords: false,
        collectionVals,
      }),
    ).toEqual([{ '@type': 'Organization' }]);
  });

  test('a listing page with records adds the collection page', () => {
    expect(
      getJobJsonldDict({
        isDetailPage: false,
        baseSchemas,
        jobVals,
        hasRecords: true,
        collectionVals,
      }),
    ).toEqual([{ '@type': 'Organization' }, collectionVals]);
    expect(
      getJobJsonldDict({
        isDetailPage: false,
        baseSchemas,
        jobVals,
        hasRecords: false,
        collectionVals,
      }),
    ).toEqual([{ '@type': 'Organization' }]);
  });
});
