import { describe, expect, test } from 'bun:test';

import {
  checkPublishWrite,
  computeCanPublishProperties,
  computeIsPublishedProperties,
  computeWebsitePublished,
  defaultIsPublished,
  finalizePublicationWrite,
  isIrUiViewPublished,
  isIrUiViewUnpublished,
  planPublishCreate,
  planPublishWrite,
  planVisibilityWrite,
  searchWebsitePublishedDomain,
  shouldFinalizePublication,
  websitePublishButtonValue,
} from '../index';

// Odoo 20 sources: addons/website/models/mixins.py and website_page_properties.py.

describe('publication basics (mixins.py:483-604)', () => {
  test('records start unpublished and the button flips the value', () => {
    expect(defaultIsPublished()).toBe(false);
    expect(websitePublishButtonValue(true)).toBe(false);
    expect(websitePublishButtonValue(false)).toBe(true);
  });

  test('website_published follows the current website', () => {
    expect(
      computeWebsitePublished({ isPublished: true, recordWebsiteId: null, currentWebsiteId: 1 }),
    ).toBe(true);
    expect(
      computeWebsitePublished({ isPublished: true, recordWebsiteId: 1, currentWebsiteId: 1 }),
    ).toBe(true);
    expect(
      computeWebsitePublished({ isPublished: true, recordWebsiteId: 2, currentWebsiteId: 1 }),
    ).toBe(false);
    expect(
      computeWebsitePublished({ isPublished: true, recordWebsiteId: 2, currentWebsiteId: null }),
    ).toBe(true);
  });

  test('the search only supports in [True], scoped to the website', () => {
    expect(
      searchWebsitePublishedDomain({ operator: 'in', value: [true], currentWebsiteId: 1 }),
    ).toEqual({
      isPublished: true,
      websiteIds: [1],
    });
    expect(
      searchWebsitePublishedDomain({ operator: 'in', value: [true], currentWebsiteId: null }),
    ).toEqual({
      isPublished: true,
      websiteIds: null,
    });
    expect(
      searchWebsitePublishedDomain({ operator: '=', value: [true], currentWebsiteId: 1 }),
    ).toEqual({
      unsupported: true,
    });
    expect(
      searchWebsitePublishedDomain({ operator: 'in', value: [false], currentWebsiteId: 1 }),
    ).toEqual({
      unsupported: true,
    });
  });
});

describe('publish writes (mixins.py:609-664)', () => {
  test('publishing requires the right', () => {
    expect(checkPublishWrite({ vals: { is_published: true }, canPublish: false })).toBe(
      'access-denied',
    );
    expect(checkPublishWrite({ vals: { website_published: true }, canPublish: false })).toBe(
      'access-denied',
    );
    expect(checkPublishWrite({ vals: { is_published: true }, canPublish: true })).toBeNull();
    expect(checkPublishWrite({ vals: { name: 'x' }, canPublish: false })).toBeNull();
  });

  test('publishing clears the schedule, archiving and scheduling unpublish', () => {
    expect(planPublishWrite({ is_published: true })).toEqual({
      is_published: true,
      publish_on: false,
    });
    expect(planPublishWrite({ website_published: true, publish_on: '2026-01-01' })).toEqual({
      website_published: true,
      publish_on: false,
    });
    expect(planPublishWrite({ active: false, is_published: true })).toEqual({
      active: false,
      is_published: false,
      publish_on: false,
    });
    expect(planPublishWrite({ publish_on: '2026-01-01' })).toEqual({
      publish_on: '2026-01-01',
      is_published: false,
    });
  });

  test('an already published record keeps is_published when rescheduled', () => {
    expect(planPublishWrite({ publish_on: '2026-01-01', is_published: true })).toEqual({
      publish_on: false,
      is_published: true,
    });
  });

  test('create unpublishes archived or scheduled records', () => {
    expect(
      planPublishCreate({
        isPublished: true,
        canPublish: false,
        hasActiveField: false,
        active: true,
        publishOn: false,
      }),
    ).toEqual({ error: 'access-denied', isPublished: true, scheduleNeeded: false });
    expect(
      planPublishCreate({
        isPublished: true,
        canPublish: true,
        hasActiveField: true,
        active: false,
        publishOn: false,
      }),
    ).toEqual({ isPublished: false, scheduleNeeded: false });
    expect(
      planPublishCreate({
        isPublished: true,
        canPublish: true,
        hasActiveField: false,
        active: true,
        publishOn: 'date',
      }),
    ).toEqual({ isPublished: false, scheduleNeeded: true });
    expect(
      planPublishCreate({
        isPublished: false,
        canPublish: true,
        hasActiveField: false,
        active: true,
        publishOn: 'date',
      }),
    ).toEqual({ isPublished: false, scheduleNeeded: true });
  });

  test('a newly published record is finalized once', () => {
    expect(shouldFinalizePublication({ isPublished: true, publishedDate: null })).toBe(true);
    expect(shouldFinalizePublication({ isPublished: true, publishedDate: '2026-01-01' })).toBe(
      false,
    );
    expect(shouldFinalizePublication({ isPublished: false, publishedDate: null })).toBe(false);
    const now = new Date('2026-01-01T12:00:00Z');
    expect(finalizePublicationWrite(now)).toEqual({ published_date: now, publish_on: false });
  });
});

describe('page properties publication (website_page_properties.py:132-187)', () => {
  test('views read their visibility, other targets their own field', () => {
    expect(
      computeIsPublishedProperties({
        targetIsView: true,
        viewPublished: true,
        targetHasIsPublished: false,
        targetIsPublished: false,
      }),
    ).toBe(true);
    expect(
      computeIsPublishedProperties({
        targetIsView: false,
        viewPublished: false,
        targetHasIsPublished: true,
        targetIsPublished: true,
      }),
    ).toBe(true);
    expect(
      computeIsPublishedProperties({
        targetIsView: false,
        viewPublished: true,
        targetHasIsPublished: false,
        targetIsPublished: true,
      }),
    ).toBe(false);
  });

  test('can_publish is always false for views', () => {
    expect(
      computeCanPublishProperties({
        targetIsView: true,
        targetHasCanPublish: true,
        targetCanPublish: true,
      }),
    ).toBe(false);
    expect(
      computeCanPublishProperties({
        targetIsView: false,
        targetHasCanPublish: true,
        targetCanPublish: true,
      }),
    ).toBe(true);
    expect(
      computeCanPublishProperties({
        targetIsView: false,
        targetHasCanPublish: false,
        targetCanPublish: true,
      }),
    ).toBe(false);
  });

  test('an ir.ui.view is unpublished only when restricted to the unpublish group', () => {
    expect(
      isIrUiViewUnpublished({
        visibility: 'restricted_group',
        hasUnpublishGroupInImpliedIds: true,
      }),
    ).toBe(true);
    expect(
      isIrUiViewUnpublished({
        visibility: 'restricted_group',
        hasUnpublishGroupInImpliedIds: false,
      }),
    ).toBe(false);
    expect(
      isIrUiViewUnpublished({ visibility: 'public', hasUnpublishGroupInImpliedIds: true }),
    ).toBe(false);
    expect(isIrUiViewPublished('')).toBe(true);
    expect(isIrUiViewPublished('public')).toBe(false);
  });
});

describe('planVisibilityWrite (website_page.py:249-253)', () => {
  test('a non restricted visibility clears the groups', () => {
    expect(planVisibilityWrite({ visibility: 'public', group_ids: [1] })).toEqual({
      visibility: 'public',
      group_ids: false,
    });
    expect(planVisibilityWrite({ visibility: 'restricted_group', group_ids: [1] })).toEqual({
      visibility: 'restricted_group',
      group_ids: [1],
    });
    expect(planVisibilityWrite({ name: 'x' })).toEqual({ name: 'x' });
  });
});
