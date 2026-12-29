# pos_hr_restaurant (Odoo 20 -> addon-pos-hr-restaurant)

## Scope

- Odoo source: `odoo-old/addons/pos_hr_restaurant` (pinned ref `67611077d3ee`).
- Manifest: `POS HR Restaurant`, depends on `pos_hr` and `pos_restaurant`, `auto_install: true`, assets `web.assets_tests` (tours only).
- The addon has no Python models, no controllers, no data/views, and no security rules. It is a link/glue addon that adapts PoS behavior when `pos_hr` and `pos_restaurant` are both installed.

## Ported (pure)

| Odoo source | Ported target | Status | Evidence |
| --- | --- | --- | --- |
| `__manifest__.py` name/depends/auto_install | `POS_HR_RESTAURANT_NAME`, `POS_HR_RESTAURANT_DEPENDS`, `POS_HR_RESTAURANT_AUTO_INSTALL` | ported | Manifest contract transcribed as pure constants; tests assert the name, dependency pair and auto-install flag. |
| Post-login landing screen when HR login is used in restaurant mode (`test_post_login_default_screen_is_tables`, `test_post_login_default_screen_is_register`) | `resolvePostLoginDefaultScreen(defaultScreen)` + `PosDefaultScreen` | ported (decision) | Tours show `default_screen='tables'` lands on FloorScreen and `default_screen='register'` lands on ProductScreen after employee login; the resolver returns the configured screen with the Odoo field default (`tables`) as fallback. |

## Gaps / unknown / out of scope

| Odoo source | Status | Notes / evidence |
| --- | --- | --- |
| `static/tests/tours/pos_hr_restaurant_tour.js` (OWL tour execution) | out of scope | Frontend tour assets run in the Odoo web test runner; this repo ports pure/domain decisions only. The tour steps are used as evidence for the landing-screen decision. |
| `test_employee_chatter_with_tracked_order` (employee switch mid-session on a tracked restaurant order keeps the new employee in chatter, not the old one) | unknown / not ported here | The test lives in this glue addon but the behavior is implemented in `pos_hr` order/employee tracking and mail chatter integration (no Python code in `pos_hr_restaurant`). `addon-pos-hr` / `addon-pos-restaurant` packages do not exist in this workspace, so the cross-addon chatter attribution cannot be verified or ported here; mark as owned by the pos_hr/pos_restaurant ports. |
| Auto-install wiring at module-install time | out of scope | Odoo module graph/install is not represented in addon packages; the auto_install decision is recorded as data only. |
| i18n (`i18n/*.po`) | out of scope | Translation assets are not ported. |

## Evidence

- Source tree: `addons/pos_hr_restaurant` contains only `__init__.py`, `__manifest__.py`, `static/tests/tours/pos_hr_restaurant_tour.js`, `tests/__init__.py`, `tests/test_frontend.py`, and `i18n/*` (no `models/`, no controllers, no data).
- Tests: `packages/addon-pos-hr-restaurant/tests/pos-hr-restaurant.test.ts` (manifest contract + landing-screen resolution, including the two tour-backed cases and fallback cases).

## Parity status

`partial` — the addon's only portable decisions (manifest contract and the post-login default-screen routing guarded by its tours) are ported as pure functions/constants. The addon contains no server-side logic; the remaining tour (`test_employee_chatter_with_tracked_order`) exercises pos_hr/pos_restaurant/mail runtime behavior that is not present in this workspace and is left unknown.
