// Public entry point: pure ports of the Odoo 20 pos_hr_restaurant link addon.
// Odoo source: odoo-old/addons/pos_hr_restaurant (pinned ref 67611077d3ee).
// The addon is a glue module (depends on pos_hr and pos_restaurant,
// auto_install true) with no Python models; it carries only web.assets_tests
// tours. The portable decision is the post-login landing screen selected by
// pos.config.default_screen when HR employee login is used in restaurant mode.
// Implementation lives in lib/ and is private (packages/README.md). The OWL
// frontend, tours, ORM and mail tracking are not ported; docs/diff/pos_hr_restaurant.md
// maps every source item to ported, gap or out of scope.

export type { PosDefaultScreen } from './lib/pos-hr-restaurant';
export {
  POS_HR_RESTAURANT_AUTO_INSTALL,
  POS_HR_RESTAURANT_DEPENDS,
  POS_HR_RESTAURANT_NAME,
  resolvePostLoginDefaultScreen,
} from './lib/pos-hr-restaurant';
