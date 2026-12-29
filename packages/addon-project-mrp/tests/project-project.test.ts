import { describe, expect, test } from 'bun:test';

import { buildBomAction, buildProductionAction, computeProjectCounts } from '../index';

// Odoo 20 source: odoo-old/addons/project_mrp/models/project_project.py.
//   _compute_bom_count         :12-20
//   _compute_production_count  :22-30
//   action_view_mrp_bom        :32-41
//   action_view_mrp_production :43-52

const baseAction = {
  id: 42,
  name: 'Bills of Materials',
  res_model: 'mrp.bom',
  view_mode: 'list,form',
  type: 'ir.actions.act_window',
  views: [
    [99, 'list'],
    [98, 'form'],
  ],
};

const baseInput = {
  action: baseAction,
  projectId: 7n,
  recordIds: [1n],
  fromEmbeddedAction: false,
};

describe('computeProjectCounts (_compute_bom_count, :12-20; _compute_production_count, :22-30)', () => {
  test('each project gets its grouped count', () => {
    // :13-18: dict(_read_group([('project_id', 'in', self.ids)], ['project_id'], ['__count']))
    expect(
      computeProjectCounts(
        [7n, 8n],
        [
          { projectId: 7n, count: 3 },
          { projectId: 8n, count: 1 },
        ],
      ),
    ).toEqual(
      new Map([
        [7n, 3],
        [8n, 1],
      ]),
    );
  });

  test('a project without a row gets 0, like the stored None', () => {
    expect(computeProjectCounts([7n, 8n], [{ projectId: 7n, count: 3 }])).toEqual(
      new Map([
        [7n, 3],
        [8n, 0],
      ]),
    );
  });

  test('rows of projects outside the batch are ignored', () => {
    expect(computeProjectCounts([7n], [{ projectId: 9n, count: 4 }])).toEqual(new Map([[7n, 0]]));
  });
});

describe('buildBomAction (action_view_mrp_bom, :32-41)', () => {
  test('the action is restricted to the project with its context replaced', () => {
    // :35-36: action['domain'] = [('project_id', '=', self.id)]
    //         action['context'] = {'default_project_id': self.id}
    const action = buildBomAction(baseInput);
    expect(action).toMatchObject({
      id: 42,
      name: 'Bills of Materials',
      res_model: 'mrp.bom',
      type: 'ir.actions.act_window',
    });
    expect(action.domain).toEqual([{ field: 'project_id', operator: '=', value: 7n }]);
    expect(action.context).toEqual({ default_project_id: 7n });
  });

  test('one BoM forces its form view', () => {
    // :38-40: if not from_embedded_action and len(boms) == 1
    expect(buildBomAction(baseInput)).toMatchObject({ views: [[false, 'form']], res_id: 1n });
  });

  test('several BoMs keep the base action views', () => {
    const action = buildBomAction({ ...baseInput, recordIds: [1n, 2n] });
    expect(action).toMatchObject({ views: baseAction.views });
    expect(action).not.toHaveProperty('res_id');
  });

  test('an embedded action never forces the form view', () => {
    const action = buildBomAction({ ...baseInput, fromEmbeddedAction: true });
    expect(action).toMatchObject({ views: baseAction.views });
    expect(action).not.toHaveProperty('res_id');
  });
});

describe('buildProductionAction (action_view_mrp_production, :43-52)', () => {
  test('the context also keeps the project compute from overriding it', () => {
    // :47: {'default_project_id': self.id, 'from_project_action': True}
    expect(buildProductionAction(baseInput).context).toEqual({
      default_project_id: 7n,
      from_project_action: true,
    });
  });

  test('one production forces its form view', () => {
    expect(buildProductionAction(baseInput)).toMatchObject({
      views: [[false, 'form']],
      res_id: 1n,
    });
  });
});
