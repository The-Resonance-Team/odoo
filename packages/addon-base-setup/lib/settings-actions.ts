// Pure port of base_setup's res.config.settings window actions.
//
// Source: odoo-old/addons/base_setup/models/res_config_settings.py
// (Odoo 20 @ 67611077d3ee). XML-id resolution, record creation and the
// transient-model writes stay in the caller.
import type { WindowAction } from './action';

/**
 * `open_new_user_default_groups` (res_config_settings.py:55-76): the new-user
 * default group form, opened in a dialog. When `base.default_user_group`
 * does not exist yet, the caller first creates the group (named "Default
 * access for new users") and its ir.model.data row, then passes the new id.
 */
export function buildDefaultUserGroupsAction(groupId: number, formViewId: number): WindowAction {
  return {
    type: 'ir.actions.act_window',
    name: 'Edit new user default group',
    view_mode: 'form',
    res_model: 'res.groups',
    res_id: groupId,
    views: [[formViewId, 'form']],
    target: 'new',
  };
}

/**
 * `_prepare_report_view_action` (res_config_settings.py:78-86): the form view
 * of an ir.ui.view, given its already resolved id.
 */
export function buildReportViewAction(viewId: number): WindowAction {
  return {
    type: 'ir.actions.act_window',
    res_model: 'ir.ui.view',
    view_mode: 'form',
    res_id: viewId,
  };
}

/**
 * `edit_external_header` (res_config_settings.py:88-91): without an external
 * report layout there is no action (Odoo returns False); otherwise the
 * layout key is resolved to a view and its form action is returned. The
 * xml-id lookup is the caller's `resolveViewId`.
 */
export function editExternalHeader(
  layoutKey: string | null | undefined,
  resolveViewId: (xmlId: string) => number,
): WindowAction | null {
  if (!layoutKey) {
    return null;
  }
  return buildReportViewAction(resolveViewId(layoutKey));
}
