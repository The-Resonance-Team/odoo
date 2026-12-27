import { describe, expect, test } from 'bun:test';

import {
  POST_SET_TABLE_ACTIONS,
  planPostSetTableActions,
  shouldRefreshRewardsAfterSetTable,
} from '../index';

describe('post setTable reward refresh', () => {
  test('refreshes rewards after a table is selected', () => {
    // Odoo pos_restaurant_loyalty/pos_store.js patches setTable to call
    // updateRewards() after super.setTable(...). This keeps rewards attached
    // when switching tables/floors (PosRestaurantRewardStay tour).
    expect(shouldRefreshRewardsAfterSetTable()).toBe(true);
  });

  test('plans updateRewards as the post-setTable action', () => {
    expect(planPostSetTableActions()).toEqual(['updateRewards']);
  });

  test('exposes the stable post-setTable action list', () => {
    expect(POST_SET_TABLE_ACTIONS).toEqual(['updateRewards']);
  });
});
