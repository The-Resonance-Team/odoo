import { describe, expect, test } from 'bun:test';

import { buildOpenProjectAction, computeBomGenerationAction, computeProjectId } from '../index';

// Odoo 20 source: odoo-old/addons/project_mrp/models/mrp_production.py.
//   _compute_project_id :11-15
//   action_generate_bom :17-20
//   action_open_project :22-29

describe('computeProjectId (_compute_project_id, :11-15)', () => {
  test('the production follows its BoM project', () => {
    // :14-15: production.project_id = production.bom_id.project_id
    expect(computeProjectId({ bomProjectId: 5n, fromProjectAction: false })).toEqual({
      assign: true,
      projectId: 5n,
    });
  });

  test('an empty BoM project assigns an empty many2one', () => {
    expect(computeProjectId({ bomProjectId: null, fromProjectAction: false })).toEqual({
      assign: true,
      projectId: null,
    });
  });

  test('from_project_action keeps the project already set', () => {
    // :13: if not self.env.context.get('from_project_action')
    expect(computeProjectId({ bomProjectId: 5n, fromProjectAction: true })).toEqual({
      assign: false,
      projectId: null,
    });
  });
});

describe('computeBomGenerationAction (action_generate_bom, :17-20)', () => {
  test('the project is added to the existing context', () => {
    const action = { type: 'ir.actions.act_window', context: { default_product_tmpl_id: 3n } };
    expect(computeBomGenerationAction(action, 7n)).toEqual({
      type: 'ir.actions.act_window',
      context: { default_product_tmpl_id: 3n, default_project_id: 7n },
    });
  });

  test('an empty project stays False, like an empty many2one id', () => {
    // :19: action['context']['default_project_id'] = self.project_id.id
    expect(computeBomGenerationAction({ context: {} }, null).context).toEqual({
      default_project_id: false,
    });
  });

  test('the input action is not mutated', () => {
    const action = { context: { keep: 1 } };
    computeBomGenerationAction(action, 7n);
    expect(action).toEqual({ context: { keep: 1 } });
  });
});

describe('buildOpenProjectAction (action_open_project, :22-29)', () => {
  test('the project form action', () => {
    expect(buildOpenProjectAction(7n)).toEqual({
      type: 'ir.actions.act_window',
      res_model: 'project.project',
      view_mode: 'form',
      res_id: 7n,
    });
  });

  test('an empty project id is False', () => {
    expect(buildOpenProjectAction(null).res_id).toBe(false);
  });
});
