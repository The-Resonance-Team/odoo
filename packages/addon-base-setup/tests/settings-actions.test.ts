import { describe, expect, test } from 'bun:test';

import { buildDefaultUserGroupsAction, buildReportViewAction, editExternalHeader } from '../index';

// Source: odoo-old/addons/base_setup/models/res_config_settings.py
// (Odoo 20 @ 67611077d3ee).

describe('open_new_user_default_groups (:55-76)', () => {
  test('the dialog action for the default group form', () => {
    expect(buildDefaultUserGroupsAction(7, 42)).toEqual({
      type: 'ir.actions.act_window',
      name: 'Edit new user default group',
      view_mode: 'form',
      res_model: 'res.groups',
      res_id: 7,
      views: [[42, 'form']],
      target: 'new',
    });
  });
});

describe('_prepare_report_view_action (:78-86)', () => {
  test('a resolved template id opens the ir.ui.view form', () => {
    expect(buildReportViewAction(12)).toEqual({
      type: 'ir.actions.act_window',
      res_model: 'ir.ui.view',
      view_mode: 'form',
      res_id: 12,
    });
  });
});

describe('edit_external_header (:88-91)', () => {
  test('no external layout returns False and never resolves an xml id', () => {
    let resolved: string | null = null;
    const action = editExternalHeader(null, (xmlId) => {
      resolved = xmlId;
      return 1;
    });
    expect(action).toBeNull();
    expect(resolved).toBeNull();
  });

  test('the layout key is resolved and opened as a view form', () => {
    expect(editExternalHeader('web.external_layout', () => 12)).toEqual({
      type: 'ir.actions.act_window',
      res_model: 'ir.ui.view',
      view_mode: 'form',
      res_id: 12,
    });
  });
});
