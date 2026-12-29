import { describe, expect, test } from 'bun:test';

import {
  applyServiceTrackingOnchange,
  checkProjectAndTemplate,
  computeServicePolicy,
  computeTaskTemplateId,
  getGeneralToService,
  getSaleableTrackingTypes,
  getServicePolicyValues,
  getServiceToGeneral,
  inverseServicePolicy,
  normalizeProductTypeWrite,
  prepareInvoicingTooltipCode,
  prepareServiceTrackingTooltipCode,
} from '../index';

// Odoo 20 source: odoo-old/addons/sale_project/models/product_template.py
// and product_product.py. Odoo cases:
// sale_project/tests/test_sale_project.py::test_sale_order_line_view_form_editable
// asserts the ordered_prepaid/delivered_milestones/delivered_manual values.

describe('service policy selection and mapping (product_template.py:10-107)', () => {
  test('the milestone policy is only listed when the feature is enabled', () => {
    expect(getServicePolicyValues(false)).toEqual(['ordered_prepaid', 'delivered_manual']);
    expect(getServicePolicyValues(true)).toEqual([
      'ordered_prepaid',
      'delivered_milestones',
      'delivered_manual',
    ]);
  });

  test('service to general maps the three policies', () => {
    expect(getServiceToGeneral('ordered_prepaid')).toEqual({
      invoicePolicy: 'order',
      serviceType: 'manual',
    });
    expect(getServiceToGeneral('delivered_milestones')).toEqual({
      invoicePolicy: 'delivery',
      serviceType: 'milestones',
    });
    expect(getServiceToGeneral('delivered_manual')).toEqual({
      invoicePolicy: 'delivery',
      serviceType: 'manual',
    });
    expect(getServiceToGeneral('unknown')).toEqual({
      invoicePolicy: false,
      serviceType: false,
    });
  });

  test('general to service is the reverse map', () => {
    expect(getGeneralToService('order', 'manual')).toBe('ordered_prepaid');
    expect(getGeneralToService('delivery', 'milestones')).toBe('delivered_milestones');
    expect(getGeneralToService('delivery', 'manual')).toBe('delivered_manual');
    expect(getGeneralToService('order', 'timesheet')).toBe(false);
  });

  test('a service product without a matching pair defaults to ordered_prepaid', () => {
    expect(computeServicePolicy('order', 'manual', 'service')).toBe('ordered_prepaid');
    expect(computeServicePolicy('delivery', 'milestones', 'service')).toBe('delivered_milestones');
    expect(computeServicePolicy('order', 'timesheet', 'service')).toBe('ordered_prepaid');
    expect(computeServicePolicy('order', 'timesheet', 'consu')).toBe(false);
  });

  test('the inverse sets both general fields from the policy', () => {
    expect(inverseServicePolicy('delivered_manual')).toEqual({
      invoicePolicy: 'delivery',
      serviceType: 'manual',
    });
    expect(inverseServicePolicy('')).toEqual({ invoicePolicy: false, serviceType: false });
  });
});

describe('project and template link (product_template.py:56-145)', () => {
  test('a task template from another project is cleared', () => {
    expect(computeTaskTemplateId(5n, 5n)).toBe(5n);
    expect(computeTaskTemplateId(5n, 6n)).toBeNull();
    expect(computeTaskTemplateId(null, 6n)).toBeNull();
  });

  test('the constraint names the invalid combination', () => {
    const base = { projectId: null, projectTemplateId: null, productName: 'P' };
    expect(checkProjectAndTemplate({ ...base, serviceTracking: 'no', projectId: 1n })).toEqual({
      code: 'not_generating_project',
      productName: 'P',
    });
    expect(
      checkProjectAndTemplate({ ...base, serviceTracking: 'no', projectTemplateId: 2n }),
    ).toEqual({ code: 'not_generating_project', productName: 'P' });
    expect(
      checkProjectAndTemplate({
        ...base,
        serviceTracking: 'task_global_project',
        projectTemplateId: 2n,
      }),
    ).toEqual({ code: 'global_task_with_template', productName: 'P' });
    for (const tracking of ['task_in_project', 'project_only']) {
      expect(
        checkProjectAndTemplate({ ...base, serviceTracking: tracking, projectId: 1n }),
      ).toEqual({ code: 'project_with_global_project', productName: 'P' });
    }
    expect(
      checkProjectAndTemplate({
        ...base,
        serviceTracking: 'task_in_project',
        projectTemplateId: 2n,
      }),
    ).toBeNull();
    expect(
      checkProjectAndTemplate({
        ...base,
        serviceTracking: 'task_global_project',
        projectId: 1n,
      }),
    ).toBeNull();
  });

  test('the onchange clears the field the tracking does not use', () => {
    expect(applyServiceTrackingOnchange('no', { projectId: 1n, projectTemplateId: 2n })).toEqual({
      projectId: null,
      projectTemplateId: null,
    });
    expect(
      applyServiceTrackingOnchange('task_global_project', {
        projectId: 1n,
        projectTemplateId: 2n,
      }),
    ).toEqual({ projectId: 1n, projectTemplateId: null });
    expect(
      applyServiceTrackingOnchange('project_only', {
        projectId: 1n,
        projectTemplateId: 2n,
      }),
    ).toEqual({ projectId: null, projectTemplateId: 2n });
    expect(
      applyServiceTrackingOnchange('task_in_project', {
        projectId: 1n,
        projectTemplateId: 2n,
      }),
    ).toEqual({ projectId: null, projectTemplateId: 2n });
    const untouched = { projectId: 1n, projectTemplateId: 2n };
    expect(applyServiceTrackingOnchange('other', untouched)).toBe(untouched);
  });

  test('a non-service type forces no tracking and no project', () => {
    expect(
      normalizeProductTypeWrite({
        productType: 'consu',
        serviceTracking: 'task_in_project',
        projectId: 3n,
      }),
    ).toEqual({ productType: 'consu', serviceTracking: 'no', projectId: null });
    const service = { productType: 'service', serviceTracking: 'project_only', projectId: 3n };
    expect(normalizeProductTypeWrite(service)).toBe(service);
  });

  test('tooltips keep only the addon-specific codes', () => {
    expect(prepareServiceTrackingTooltipCode('task_global_project')).toBe('task_global_project');
    expect(prepareServiceTrackingTooltipCode('no')).toBe('no');
    expect(prepareServiceTrackingTooltipCode('other')).toBeNull();
    expect(prepareInvoicingTooltipCode('delivered_milestones')).toBe('delivered_milestones');
    expect(prepareInvoicingTooltipCode('ordered_prepaid')).toBeNull();
  });

  test('the saleable tracking types are appended to the base list', () => {
    expect(getSaleableTrackingTypes(['no'])).toEqual([
      'no',
      'task_global_project',
      'task_in_project',
      'project_only',
    ]);
  });
});
