# POS restaurant loyalty

## Scope

Odoo 20 `pos_restaurant_loyalty` is a bridge module between
`pos_restaurant` and `pos_loyalty` (`depends: ['pos_restaurant',
'pos_loyalty']`, `auto_install: True`). It contains no Python model code and
no data/views; its only behavior is two frontend patches that keep loyalty
rewards compatible with restaurant courses and table switching.

The rewrite adds `packages/addon-pos-restaurant-loyalty`: one root entry
point, `packages/addon-pos-restaurant-loyalty/index.ts`, with `lib/` private.
Tests import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-pos-restaurant-loyalty` sits in tier 5,
above `addon-pos-loyalty` (tier 4). The Odoo dependency on `pos_restaurant` is
recorded but not represented as a workspace package dependency because
`addon-pos-restaurant` is not present in this branch.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_restaurant_loyalty/`).

"Ported" means the pure decision is in `addon-pos-restaurant-loyalty` and
unit-tested; it does not mean the OWL runtime, POS store, DOM, tours, assets
or ORM around it are ported.

## Method mapping

### `LoyaltyReward.getRewardLines` patch (`static/src/overrides/models/loyalty_reward.js`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `getRewardLines` (patch) | `static/src/overrides/models/loyalty_reward.js:5-17` | `stampRewardLinesWithLastCourse` | **Ported**: when `order.hasCourses()` is true, every returned reward line receives `course_id = order.getLastCourse()`; when the order has no courses, lines are returned unchanged. The function is pure and returns new line objects without mutating input. Evidence: `tests/reward-lines.test.ts`; Odoo tour `test_loyalty_reward_with_courses` shows reward lines remain in the cart when courses are applied before or after adding the product (`static/tests/tours/PosRestaurantLoyaltyTour.js:30-52`, `tests/test_pos_restaurant_loyalty.py:46-81`). |

### `PosStore.setTable` patch (`static/src/overrides/models/pos_store.js`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `setTable` (patch) | `static/src/overrides/models/pos_store.js:6-13` | `shouldRefreshRewardsAfterSetTable`, `planPostSetTableActions`, `POST_SET_TABLE_ACTIONS` | **Ported** for the bridge decision: after `super.setTable(...)` completes, loyalty rewards must be refreshed (`updateRewards()`). The actual table selection, async store lifecycle and reward recomputation are runtime concerns outside this pure package. Evidence: `tests/set-table.test.ts`; Odoo tour `PosRestaurantRewardStay` confirms the reward stays after leaving a table and returning (`static/tests/tours/PosRestaurantLoyaltyTour.js:11-28`, `tests/test_pos_restaurant_loyalty.py:14-44`). |

## Verified versus unknown

Verified by the tests under `packages/addon-pos-restaurant-loyalty/tests/`:

- Reward lines receive the order's last course id when course mode is active.
- No `course_id` is added when the order has no courses.
- Input line objects are not mutated.
- Empty reward-line lists are handled.
- The post-`setTable` bridge action is `updateRewards`.

Unknown or not implemented:

- `addon-pos-restaurant` package is absent from this branch, so the Odoo
  dependency on `pos_restaurant` is only documented, not enforced by a
  workspace package dependency.
- The OWL model/runtime wiring (`PosStore.setTable`, `PosStore.updateRewards`,
  `LoyaltyReward.getRewardLines` super call, order course model) is out of
  scope; only the pure decisions are ported.
- Course identity/shape follows the runtime object used by Odoo JS; the port
  treats it as an opaque value.
- The POS tours/assets and frontend bundle registration are out of scope.

Evidence: `odoo-old/addons/pos_restaurant_loyalty/__manifest__.py`,
`odoo-old/addons/pos_restaurant_loyalty/static/src/overrides/models/loyalty_reward.js`,
`odoo-old/addons/pos_restaurant_loyalty/static/src/overrides/models/pos_store.js`,
`odoo-old/addons/pos_restaurant_loyalty/static/tests/tours/PosRestaurantLoyaltyTour.js`,
`odoo-old/addons/pos_restaurant_loyalty/tests/test_pos_restaurant_loyalty.py`,
and the tests under `packages/addon-pos-restaurant-loyalty/tests/`.
