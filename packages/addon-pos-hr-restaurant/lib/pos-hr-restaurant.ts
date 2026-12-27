/**
 * Odoo 20 source: odoo-old/addons/pos_hr_restaurant/__manifest__.py
 *
 * pos_hr_restaurant is a link addon with no Python models. It adapts the PoS
 * when pos_hr and pos_restaurant are both installed (auto_install: true) and
 * ships only frontend tour tests. The pure, portable decisions are the manifest
 * contract and the post-login landing screen driven by pos.config.default_screen
 * (a pos_restaurant field) that the HR login flow must honor.
 */

export const POS_HR_RESTAURANT_NAME = 'POS HR Restaurant';

export const POS_HR_RESTAURANT_DEPENDS = ['pos_hr', 'pos_restaurant'] as const;

export const POS_HR_RESTAURANT_AUTO_INSTALL = true;

/**
 * pos_restaurant defines pos.config.default_screen as a selection with values
 * 'tables' and 'register' (default 'tables'). The pos_hr_restaurant tours lock
 * the combined HR-login + restaurant behavior:
 * - default_screen 'tables'  -> after employee login the floor (tables) screen
 *   is shown (test_post_login_default_screen_is_tables).
 * - default_screen 'register' -> after employee login the product (register)
 *   screen is shown (test_post_login_default_screen_is_register).
 *
 * Odoo stores the selection value on the config; the landing screen is the same
 * value. Unknown values fall back to 'tables', matching the field default.
 */
export type PosDefaultScreen = 'tables' | 'register';

export function resolvePostLoginDefaultScreen(
  defaultScreen: string | null | undefined,
): PosDefaultScreen {
  if (defaultScreen === 'register') {
    return 'register';
  }
  return 'tables';
}
