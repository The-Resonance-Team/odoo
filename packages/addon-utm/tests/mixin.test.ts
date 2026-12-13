// Ports of Odoo 20 addons/utm/tests/test_utm_consistency.py and the pure
// decisions of utm_mixin.py. Odoo test cases are cited where they exist;
// the rest are derived from the source.
import { describe, expect, test } from 'bun:test';

import {
  SELF_REQUIRED_UTM_REF,
  TRACKING_FIELDS,
  planFindOrCreate,
  planFindOrCreateRecord,
  planUtmDefaults,
  planUtmRef,
  protectedUtmRefs,
  trackingFields,
  trackingModels,
} from '../index';

describe('tracking_fields (utm_mixin.py:74-87)', () => {
  test('is the URL parameter, field and cookie triple in source order', () => {
    expect(trackingFields()).toEqual([
      { urlParameter: 'utm_campaign', fieldName: 'campaign_id', cookieName: 'odoo_utm_campaign' },
      { urlParameter: 'utm_source', fieldName: 'source_id', cookieName: 'odoo_utm_source' },
      { urlParameter: 'utm_medium', fieldName: 'medium_id', cookieName: 'odoo_utm_medium' },
      {
        urlParameter: 'utm_reference',
        fieldName: 'utm_reference',
        cookieName: 'odoo_utm_reference',
      },
    ]);
    expect(TRACKING_FIELDS).toHaveLength(4);
  });

  test('_tracking_models keeps the many2one comodels (utm_mixin.py:89-95)', () => {
    expect(
      trackingModels({
        campaign_id: { type: 'many2one', comodelName: 'utm.campaign' },
        source_id: { type: 'many2one', comodelName: 'utm.source' },
        medium_id: { type: 'many2one', comodelName: 'utm.medium' },
        utm_reference: { type: 'reference' },
        other_id: { type: 'many2one', comodelName: 'utm.other' },
      }),
    ).toEqual(new Set(['utm.campaign', 'utm.source', 'utm.medium']));
  });

  test('missing tracking fields are ignored', () => {
    expect(
      trackingModels({ campaign_id: { type: 'many2one', comodelName: 'utm.campaign' } }),
    ).toEqual(new Set(['utm.campaign']));
  });
});

describe('_find_or_create_record (utm_mixin.py:115-130; test_utm.py:25-83)', () => {
  test('strips the name and searches it exactly', () => {
    expect(planFindOrCreateRecord('  Source 3  ', false)).toEqual({
      searchName: 'Source 3',
      createValues: { name: 'Source 3' },
    });
  });

  test('sets is_auto_campaign only when the model has the field', () => {
    expect(planFindOrCreateRecord('Archived Campaign', true).createValues).toEqual({
      name: 'Archived Campaign',
      is_auto_campaign: true,
    });
  });

  test('an empty cleaned name skips the search', () => {
    // Odoo leaves "record" unbound here and raises; the port plans the create.
    expect(planFindOrCreateRecord('   ', false).searchName).toBeNull();
  });

  test('find_or_create_record dispatches tracked and untracked models', () => {
    const trackedModels = new Set(['utm.source']);
    expect(
      planFindOrCreate('utm.source', 'Source 1', {
        trackingModels: trackedModels,
        hasAutoCampaignField: false,
        recName: 'name',
      }),
    ).toEqual({
      kind: 'find-or-create',
      searchName: 'Source 1',
      createValues: { name: 'Source 1' },
    });
    expect(
      planFindOrCreate('res.partner', 'Partner 1', {
        trackingModels: trackedModels,
        hasAutoCampaignField: false,
        recName: 'name',
      }),
    ).toEqual({ kind: 'create', createValues: { name: 'Partner 1' } });
  });
});

describe('_utm_ref (utm_mixin.py:209-236; test_utm_consistency.py:16-40)', () => {
  test('returns an already existing record', () => {
    expect(planUtmRef('utm.utm_medium_email', { id: 4, name: 'Email' })).toEqual({
      kind: 'existing',
      record: { id: 4, name: 'Email' },
    });
  });

  test('an unprotected missing reference returns nothing (test:23)', () => {
    expect(planUtmRef('utm.fake_ref', null)).toEqual({ kind: 'missing' });
  });

  test('a protected missing reference plans the record and data entry (test:30-40)', () => {
    const refs = { 'utm.new_ref': ['New UTM Source', 'utm.source'] } as const;
    expect(planUtmRef('utm.new_ref', null, refs)).toEqual({
      kind: 'create',
      module: 'utm',
      xmlName: 'new_ref',
      label: 'New UTM Source',
      model: 'utm.source',
      recordValues: { name: 'New UTM Source' },
      dataValues: { name: 'new_ref', module: 'utm', model: 'utm.source' },
    });
  });

  test('a malformed protected xml id is reported', () => {
    // Odoo raises ValueError: xml_id.split('.') needs exactly two parts.
    expect(planUtmRef('utm', null, { utm: ['Label', 'utm.source'] })).toEqual({
      kind: 'malformed',
      xmlId: 'utm',
    });
    expect(planUtmRef('a.b.c', null, { 'a.b.c': ['Label', 'utm.source'] })).toEqual({
      kind: 'malformed',
      xmlId: 'a.b.c',
    });
  });

  test('SELF_REQUIRED_UTM_REF has five media and nine sources (utm_mixin.py:238-255)', () => {
    expect(protectedUtmRefs('utm.medium')).toHaveLength(5);
    expect(protectedUtmRefs('utm.source')).toHaveLength(9);
    expect(Object.keys(SELF_REQUIRED_UTM_REF)).toHaveLength(14);
    expect(SELF_REQUIRED_UTM_REF['utm.utm_source_twitter']).toEqual(['X', 'utm.source']);
  });
});

describe('default_get (utm_mixin.py:40-72)', () => {
  const fieldMetadata = {
    campaign_id: { type: 'many2one', comodelName: 'utm.campaign' },
    source_id: { type: 'many2one', comodelName: 'utm.source' },
    medium_id: { type: 'many2one', comodelName: 'utm.medium' },
    utm_reference: { type: 'reference' },
  };
  const ids: Record<string, number> = {
    'utm.campaign': 10,
    'utm.source': 11,
    'utm.medium': 12,
  };
  const base = {
    fields: ['campaign_id', 'source_id', 'medium_id', 'utm_reference'],
    fieldMetadata,
    isSuperuser: true,
    isSalesman: false,
    resolveMany2one: (comodel: string) => ids[comodel] ?? false,
    referenceExists: () => true,
  };

  test('cookies fill requested fields; missing cookies are skipped', () => {
    expect(
      planUtmDefaults({
        ...base,
        cookies: {
          odoo_utm_campaign: 'Spring',
          odoo_utm_source: 'Search',
          odoo_utm_reference: 'res.partner,3',
        },
      }),
    ).toEqual({ campaign_id: 10, source_id: 11, utm_reference: 'res.partner,3' });
  });

  test('a reference is kept only when model,id exists', () => {
    const defaults = (value: string, exists = true) =>
      planUtmDefaults({
        ...base,
        fields: ['utm_reference'],
        cookies: { odoo_utm_reference: value },
        referenceExists: () => exists,
      });
    expect(defaults('res.partner,3')).toEqual({ utm_reference: 'res.partner,3' });
    expect(defaults('res.partner')).toEqual({});
    expect(defaults('res.partner,3', false)).toEqual({});
    // Odoo's int(res_id) would raise for "abc"; the port voids the value.
    expect(defaults('res.partner,abc')).toEqual({});
  });

  test('salesmen who are not superusers get no UTM defaults', () => {
    expect(
      planUtmDefaults({
        ...base,
        cookies: { odoo_utm_campaign: 'Spring' },
        isSuperuser: false,
        isSalesman: true,
      }),
    ).toEqual({});
  });

  test('a superuser salesman still gets them', () => {
    expect(
      planUtmDefaults({
        ...base,
        fields: ['campaign_id'],
        cookies: { odoo_utm_campaign: 'Spring' },
        isSalesman: true,
      }),
    ).toEqual({ campaign_id: 10 });
  });

  test('fields outside the request and empty cookies are ignored', () => {
    expect(
      planUtmDefaults({
        ...base,
        fields: ['campaign_id'],
        cookies: { odoo_utm_source: 'Search', odoo_utm_campaign: '' },
      }),
    ).toEqual({});
  });
});
