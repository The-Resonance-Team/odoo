// Public entry point: pure ports of the Odoo 20 pos_restaurant_loyalty bridge
// between pos_restaurant and pos_loyalty. Implementation lives in lib/ and is
// private (packages/README.md). The OWL/PosStore runtime, UI, tours, assets and
// ORM are not ported; docs/diff/pos-restaurant-loyalty.md maps every method to
// ported, gap or out of scope.

export type { CourseValue, RewardCourseContext, RewardLineValue } from './lib/reward-lines';
export { stampRewardLinesWithLastCourse } from './lib/reward-lines';

export type { PostSetTableAction } from './lib/set-table';
export {
  POST_SET_TABLE_ACTIONS,
  planPostSetTableActions,
  shouldRefreshRewardsAfterSetTable,
} from './lib/set-table';
