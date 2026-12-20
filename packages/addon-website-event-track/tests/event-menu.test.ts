import { describe, expect, test } from 'bun:test';
import {
  getMenuTypeFieldMatching,
  getMenuUpdateFields,
  getWebsiteMenuEntries,
  planCopiedEventMenus,
  planMenuUnlink,
  planWebsiteMenuUpdates,
} from '../index';

describe('website event menus', () => {
  test('appends the four track entries after the base entries', () => {
    const entries = getWebsiteMenuEntries('my-event', [
      { name: 'Home', url: '/', isNewPage: false, sequence: 1, menuType: 'home', field: false },
    ]);
    expect(
      entries.map((entry) => [entry.name, entry.url, entry.sequence, entry.menuType, entry.field]),
    ).toEqual([
      ['Home', '/', 1, 'home', false],
      ['Talks', '#', 10, 'track', false],
      ['Talks', '/event/my-event/track', 10, 'track', 'track'],
      ['Agenda', '/event/my-event/agenda', 15, 'track', 'track'],
      ['Propose a talk', '/event/my-event/track_proposal', 20, 'track_proposal', 'track'],
    ]);
  });

  test('menu type matching and update fields', () => {
    expect(getMenuTypeFieldMatching({ event: 'website_menu' })).toEqual({
      event: 'website_menu',
      track_proposal: 'website_track_proposal',
    });
    expect(getMenuUpdateFields(['website_menu'])).toEqual([
      'website_menu',
      'website_track',
      'website_track_proposal',
    ]);
  });

  test('unlink only disables website_track for a removed /track menu', () => {
    const menus = [
      { menuId: 1, eventId: 10, menuType: 'track', menuUrl: '/event/x/track' },
      { menuId: 2, eventId: 10, menuType: 'track', menuUrl: '/event/x/agenda' },
      { menuId: 3, eventId: 11, menuType: 'track_proposal', menuUrl: '/event/x/track_proposal' },
      { menuId: 4, eventId: 12, menuType: 'track', menuUrl: '/event/x/track' },
    ];
    expect(planMenuUnlink({ menuIds: [1, 2, 3], websiteEventMenus: menus })).toEqual([
      { eventId: 10, fields: ['website_track'] },
    ]);
  });

  test('menu updates need a menu and follow the field filter', () => {
    const base = { eventId: 10, hasMenu: true, websiteTrack: true, websiteTrackProposal: true };
    expect(planWebsiteMenuUpdates({ ...base, hasMenu: false })).toEqual([]);
    expect(planWebsiteMenuUpdates(base)).toEqual([
      { field: 'website_track', menuType: 'track' },
      { field: 'website_track_proposal', menuType: 'track_proposal' },
    ]);
    expect(
      planWebsiteMenuUpdates({ ...base, menusUpdateByField: { website_track: [10] } }),
    ).toEqual([{ field: 'website_track', menuType: 'track' }]);
    expect(
      planWebsiteMenuUpdates({ ...base, eventId: 11, menusUpdateByField: { website_track: [10] } }),
    ).toEqual([]);
    expect(
      planWebsiteMenuUpdates({ ...base, websiteTrack: false, websiteTrackProposal: false }),
    ).toEqual([]);
  });

  test('copied menus hang under the new event menu', () => {
    expect(
      planCopiedEventMenus({ newEventMenuId: 1, trackMenuIds: [5], trackProposalMenuIds: [6, 7] }),
    ).toEqual([
      { menuId: 5, parentId: 1 },
      { menuId: 6, parentId: 1 },
      { menuId: 7, parentId: 1 },
    ]);
  });
});
