import { describe, expect, test } from 'bun:test';
import {
  computeTrackCount,
  defaultTrackTagColor,
  computeTracksTagIds,
  computeWebsiteTrack,
  computeWebsiteTrackMenuData,
  computeWebsiteTrackProposal,
  hasPublishedTrack,
  prepareJsonldPerformers,
} from '../index';

describe('event track configuration', () => {
  test('tag color default is drawn from 1 to 11', () => {
    const calls: [number, number][] = [];
    expect(
      defaultTrackTagColor((min, max) => {
        calls.push([min, max]);
        return 7;
      }),
    ).toBe(7);
    expect(calls).toEqual([[1, 11]]);
  });

  test('counts non-cancelled tracks per event', () => {
    expect(
      computeTrackCount({
        eventIds: [1, 2],
        tracks: [
          { eventId: 1, stageIsCancel: false },
          { eventId: 1, stageIsCancel: true },
          { eventId: 1, stageIsCancel: false },
          { eventId: 3, stageIsCancel: false },
        ],
      }),
    ).toEqual({ 1: 2, 2: 0 });
  });

  test('website_track propagation: type change, menu change, menu off', () => {
    const base = {
      eventTypeId: 5,
      originEventTypeId: 5,
      eventTypeWebsiteTrack: true,
      websiteMenu: true,
      originWebsiteMenu: true,
      websiteTrack: true,
    };
    expect(computeWebsiteTrack({ ...base, eventTypeId: 6, eventTypeWebsiteTrack: false })).toBe(
      false,
    );
    expect(computeWebsiteTrack({ ...base, originWebsiteMenu: false })).toBe(true);
    expect(computeWebsiteTrack({ ...base, websiteTrack: false })).toBe(true);
    expect(computeWebsiteTrack(base)).toBeUndefined();
    expect(computeWebsiteTrack({ ...base, websiteMenu: false })).toBe(false);
  });

  test('website_track_proposal follows the track flag', () => {
    const base = {
      eventTypeId: 5,
      originEventTypeId: 5,
      eventTypeWebsiteTrackProposal: true,
      websiteTrack: true,
      originWebsiteTrack: true,
      websiteTrackProposal: true,
    };
    expect(
      computeWebsiteTrackProposal({
        ...base,
        eventTypeId: 6,
        eventTypeWebsiteTrackProposal: false,
      }),
    ).toBe(false);
    expect(computeWebsiteTrackProposal({ ...base, websiteTrack: false })).toBe(false);
    expect(computeWebsiteTrackProposal({ ...base, websiteTrackProposal: false })).toBe(true);
    expect(computeWebsiteTrackProposal(base)).toBeUndefined();
  });

  test('distinct track tags drop colorless ones', () => {
    expect(
      computeTracksTagIds([
        {
          tags: [
            { id: 1, color: 5 },
            { id: 2, color: 0 },
          ],
        },
        {
          tags: [
            { id: 2, color: 0 },
            { id: 3, color: 2 },
            { id: 1, color: 5 },
          ],
        },
      ]),
    ).toEqual([1, 3]);
  });

  test('published tracks', () => {
    expect(hasPublishedTrack([{ isPublished: false }, { isPublished: true }])).toBe(true);
    expect(hasPublishedTrack([{ isPublished: false }])).toBe(false);
  });

  test('jsonld performers are published, named and deduplicated by name', () => {
    expect(
      prepareJsonldPerformers([
        { isPublished: true, partnerName: 'A', partnerIsCompany: false },
        { isPublished: true, partnerName: 'B', partnerIsCompany: true },
        { isPublished: true, partnerName: 'A', partnerIsCompany: true },
        { isPublished: false, partnerName: 'C', partnerIsCompany: false },
        { isPublished: true, partnerName: null, partnerIsCompany: false },
      ]),
    ).toEqual([
      { '@type': 'Organization', name: 'A' },
      { '@type': 'Organization', name: 'B' },
    ]);
  });

  test('event type menu data activates both flags', () => {
    expect(computeWebsiteTrackMenuData(true)).toEqual({
      websiteTrack: true,
      websiteTrackProposal: true,
    });
    expect(computeWebsiteTrackMenuData(false)).toEqual({
      websiteTrack: false,
      websiteTrackProposal: false,
    });
  });
});
