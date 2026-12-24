import { describe, expect, test } from 'bun:test';
import { computeCommunityMenu } from '../index';

// Odoo 20 source: odoo-old/addons/website_event_track_quiz/models/event_event.py
// (_compute_community_menu :10-19, pinned 67611077d3ee). The reference addon
// has no tests; the cases transcribe the branches of the compute.

describe('computeCommunityMenu', () => {
  const base = {
    eventTypeId: null,
    originEventTypeId: null,
    eventTypeCommunityMenu: false,
    websiteMenu: false,
    originWebsiteMenu: false,
    communityMenu: false,
  };

  test('a changed event type copies its community menu flag', () => {
    expect(
      computeCommunityMenu({
        ...base,
        eventTypeId: 7n,
        originEventTypeId: 6n,
        eventTypeCommunityMenu: true,
        communityMenu: false,
      }),
    ).toBe(true);
    expect(
      computeCommunityMenu({
        ...base,
        eventTypeId: 7n,
        originEventTypeId: 6n,
        eventTypeCommunityMenu: false,
        websiteMenu: true,
        communityMenu: true,
      }),
    ).toBe(false);
  });

  test('an unchanged type falls through to the website menu', () => {
    expect(
      computeCommunityMenu({
        ...base,
        eventTypeId: 7n,
        originEventTypeId: 7n,
        eventTypeCommunityMenu: true,
        websiteMenu: true,
        originWebsiteMenu: true,
        communityMenu: false,
      }),
    ).toBe(true);
  });

  test('enabling the website menu enables the community menu', () => {
    expect(
      computeCommunityMenu({
        ...base,
        websiteMenu: true,
        originWebsiteMenu: false,
        communityMenu: false,
      }),
    ).toBe(true);
  });

  test('an already enabled community menu is kept', () => {
    expect(
      computeCommunityMenu({
        ...base,
        websiteMenu: true,
        originWebsiteMenu: true,
        communityMenu: true,
      }),
    ).toBe(true);
  });

  test('disabling the website menu disables the community menu', () => {
    expect(
      computeCommunityMenu({
        ...base,
        websiteMenu: false,
        originWebsiteMenu: true,
        communityMenu: true,
      }),
    ).toBe(false);
  });
});
