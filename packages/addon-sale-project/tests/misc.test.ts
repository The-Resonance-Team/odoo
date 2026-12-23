import { describe, expect, test } from 'bun:test';

import {
  computeRoleToUsersCommands,
  computeShowRatingActive,
  getProjectReportGroupBy,
  getProjectReportSelect,
  getRecurringFieldsToCopy,
  getSaleReportSelectDict,
  getTemplateViewContext,
  getTemplateWhitelistFields,
  isSaleLineReadonly,
  onchangeProjectIds,
  prepareTemplateLineValues,
  shouldCheckBillableProjects,
  shouldRestoreAllowBillable,
} from '../index';

// Odoo 20 source: sale_project/models/project_task_type.py:9-17,
// project_task_recurrence.py:9-11, sale_order_template_line.py:10-17,
// report/sale_report.py:11-12, report/project_report.py:13-17,
// static/src/views/project_task_list/project_task_list_sale_line.js:5-13 and
// wizard/project_template_create_wizard.py:13-61.

describe('stage rating (project_task_type.py:9-17)', () => {
  test('any billable project shows the rating', () => {
    expect(computeShowRatingActive([true, false])).toBe(true);
    expect(computeShowRatingActive([false, false])).toBe(false);
    expect(computeShowRatingActive([])).toBe(false);
  });

  test('the onchange only turns the rating off', () => {
    expect(onchangeProjectIds([false], true)).toBe(false);
    expect(onchangeProjectIds([true], true)).toBe(true);
    expect(onchangeProjectIds([true], false)).toBe(false);
  });
});

describe('recurrence and template lines (project_task_recurrence.py, sale_order_template_line.py)', () => {
  test('the recurring fields add the sale line', () => {
    expect(getRecurringFieldsToCopy(['recurrence_id'])).toEqual(['recurrence_id', 'sale_line_id']);
  });

  test('a default task is not copied to a task-generating service line', () => {
    expect(prepareTemplateLineValues(true, 'task_in_project', '', { taskId: 5n })).toEqual({
      taskId: false,
    });
    expect(prepareTemplateLineValues(true, 'task_global_project', '', { taskId: 5n })).toEqual({
      taskId: false,
    });
  });

  test('a displayed section is cleared too, other lines are untouched', () => {
    expect(prepareTemplateLineValues(true, 'no', 'line_section', { taskId: 5n })).toEqual({
      taskId: false,
    });
    const values = { taskId: 5n };
    expect(prepareTemplateLineValues(true, 'no', '', values)).toBe(values);
    expect(prepareTemplateLineValues(false, 'task_in_project', '', values)).toBe(values);
  });
});

describe('report fields (report/sale_report.py, report/project_report.py)', () => {
  test('the sale report gains the order project', () => {
    expect(getSaleReportSelectDict({ price_total: 'l.price_total' })).toEqual({
      price_total: 'l.price_total',
      project_id: 'order_id.project_id',
    });
  });

  test('the task report selects and groups the sale line and order', () => {
    expect(getProjectReportSelect('t.id')).toBe(
      't.id, t.sale_line_id as sale_line_id, t.sale_order_id',
    );
    expect(getProjectReportGroupBy('t.id')).toBe('t.id, t.sale_line_id, t.sale_order_id');
  });
});

describe('list renderer and wizard (project_task_list_sale_line.js, wizard:13-61)', () => {
  test('the sale line is readonly unless all selected tasks share a partner', () => {
    expect(isSaleLineReadonly(true)).toBe(false);
    expect(isSaleLineReadonly(false)).toBe(true);
  });

  test('the role commands clear and create one line per role', () => {
    expect(computeRoleToUsersCommands(null)).toEqual({ clear: true, creates: [] });
    expect(computeRoleToUsersCommands([1n, 2n])).toEqual({
      clear: true,
      creates: [
        { roleId: 1n, userIds: [] },
        { roleId: 2n, userIds: [] },
      ],
    });
  });

  test('the wizard whitelist includes the partner only for billable templates', () => {
    expect(getTemplateWhitelistFields(['a'], true)).toEqual(['a', 'partner_id']);
    expect(getTemplateWhitelistFields(['a'], false)).toEqual(['a']);
  });

  test('the template view context forwards the sale defaults only from the sale action', () => {
    const context = { keep: 'me' };
    expect(
      getTemplateViewContext(context, false, {
        partnerId: 1n,
        reinvoicedSaleOrderId: 2n,
        saleLineId: 3n,
      }),
    ).toBe(context);
    expect(
      getTemplateViewContext(context, true, {
        partnerId: 1n,
        reinvoicedSaleOrderId: 2n,
        saleLineId: 3n,
      }),
    ).toEqual({
      keep: 'me',
      default_partner_id: 1n,
      default_reinvoiced_sale_order_id: 2n,
      default_sale_line_id: 3n,
    });
  });
});

describe('billable save confirmation (project_project_form_controller.js:10-35)', () => {
  test('only a switch to non-billable asks the server', () => {
    expect(shouldCheckBillableProjects({ allow_billable: false })).toBe(true);
    expect(shouldCheckBillableProjects({ allow_billable: true })).toBe(false);
    expect(shouldCheckBillableProjects({ name: 'Project' })).toBe(false);
  });

  test('a cancelled dialog restores allow_billable only when a link exists', () => {
    expect(shouldRestoreAllowBillable(true, false)).toBe(true);
    expect(shouldRestoreAllowBillable(true, true)).toBe(false);
    expect(shouldRestoreAllowBillable(false, false)).toBe(false);
  });
});
