import { describe, expect, test } from 'bun:test';

import {
  computeServiceUpsellThresholdRatio,
  computeVisibleReinvoicePolicy,
  getMasterDataError,
  getOnchangeServicePolicyUpdates,
  getServiceToGeneralMap,
  INVOICING_TOOLTIP_TIMESHEET,
  isDeliveredTimesheet,
  MASTER_TIMESHEET_PRODUCT_ERROR,
  onchangeServiceFields,
  prepareInvoicingTooltip,
  selectionServicePolicy,
} from '../index';

// Odoo 20 source: odoo-old/addons/sale_timesheet/models/product_template.py
// _selection_service_policy :14-17, _compute_service_upsell_threshold_ratio
// :29-42, _compute_visible_reinvoice_policy :44-49, _prepare_invoicing_tooltip
// :51-54, _onchange_service_fields :56-71, _get_service_to_general_map :73-79,
// _get_onchange_service_policy_updates :81-90, _unlink_except_master_data and
// write :114-130; product_product.py _is_delivered_timesheet :10-14,
// _onchange_service_fields :16-32, master data guards :34-58.

describe('selectionServicePolicy (_selection_service_policy, :14-17)', () => {
  test('delivered_timesheet is inserted at index 1', () => {
    expect(
      selectionServicePolicy([
        ['ordered_prepaid', 'Prepaid'],
        ['manual', 'Manual'],
      ]),
    ).toEqual([
      ['ordered_prepaid', 'Prepaid'],
      ['delivered_timesheet', 'Based on Timesheets'],
      ['manual', 'Manual'],
    ]);
  });
});

describe('computeServiceUpsellThresholdRatio (:29-42)', () => {
  const base = {
    uomId: 5n,
    uomFactor: 0.001,
    uomName: 'kg',
    unitUomId: 4n,
    hourUomFactor: 1,
    companyTimesheetEncodeUomId: null as bigint | null,
    companyTimesheetEncodeUomFactor: 1,
    companyTimesheetEncodeUomName: 'Hours',
    envCompanyTimesheetEncodeUomId: 2n,
    envCompanyTimesheetEncodeUomFactor: 8,
    envCompanyTimesheetEncodeUomName: 'Days',
  };

  test('a unit sold as units shows the conversion to the encoding unit', () => {
    expect(computeServiceUpsellThresholdRatio({ ...base, uomId: 4n, uomFactor: 2 })).toBe(
      '(1 kg = 8.00 Days)',
    );
    expect(
      computeServiceUpsellThresholdRatio({
        ...base,
        uomId: 4n,
        uomFactor: 2,
        companyTimesheetEncodeUomId: 3n,
        companyTimesheetEncodeUomFactor: 2,
        companyTimesheetEncodeUomName: 'Half-days',
      }),
    ).toBe('(1 kg = 2.00 Half-days)');
  });

  test('another unit or an equal hour factor has no ratio', () => {
    expect(computeServiceUpsellThresholdRatio({ ...base, uomId: 5n })).toBeNull();
    expect(computeServiceUpsellThresholdRatio({ ...base, uomId: null })).toBeNull();
    expect(
      computeServiceUpsellThresholdRatio({ ...base, uomId: 4n, uomFactor: 1, hourUomFactor: 1 }),
    ).toBeNull();
  });
});

describe('computeVisibleReinvoicePolicy (:44-49)', () => {
  test('the group makes the policy visible', () => {
    expect(computeVisibleReinvoicePolicy({ hasGroup: true, visibleReinvoicePolicy: false })).toBe(
      true,
    );
    expect(computeVisibleReinvoicePolicy({ hasGroup: false, visibleReinvoicePolicy: false })).toBe(
      false,
    );
    expect(computeVisibleReinvoicePolicy({ hasGroup: false, visibleReinvoicePolicy: true })).toBe(
      true,
    );
  });
});

describe('prepareInvoicingTooltip (:51-54)', () => {
  test('a delivered timesheet explains the invoicing', () => {
    expect(
      prepareInvoicingTooltip({ servicePolicy: 'delivered_timesheet', baseTooltip: 'base' }),
    ).toBe(INVOICING_TOOLTIP_TIMESHEET);
    expect(prepareInvoicingTooltip({ servicePolicy: 'ordered_prepaid', baseTooltip: 'base' })).toBe(
      'base',
    );
  });
});

describe('onchangeServiceFields (:56-71, product_product.py:16-32)', () => {
  const base = {
    productType: 'service',
    serviceType: 'timesheet',
    servicePolicy: 'delivered_timesheet',
    originServicePolicy: null as string | null,
    originUomId: null as bigint | null,
    defaultUomId: 7n as bigint | null,
    defaultUomIsTime: false,
    hourUomId: 1n,
    defaultGetUomId: 9n as bigint | null,
  };

  // Odoo case: test_onchange_uom_service_product (test_sale_timesheet.py)
  // and test_open_product_form_with_default_uom_id (test_project.py).
  test('a timesheet service with a changed policy takes a time default or hours', () => {
    expect(onchangeServiceFields(base)).toBe(1n);
    expect(onchangeServiceFields({ ...base, defaultUomIsTime: true })).toBe(7n);
    expect(onchangeServiceFields({ ...base, defaultUomId: null })).toBe(1n);
  });

  test('a same policy restores the origin, default or model default', () => {
    expect(
      onchangeServiceFields({
        ...base,
        originServicePolicy: 'delivered_timesheet',
        originUomId: 3n,
      }),
    ).toBe(3n);
    expect(
      onchangeServiceFields({
        ...base,
        originServicePolicy: 'delivered_timesheet',
        defaultUomId: 7n,
      }),
    ).toBe(7n);
    expect(
      onchangeServiceFields({
        ...base,
        originServicePolicy: 'delivered_timesheet',
        defaultUomId: null,
        defaultGetUomId: 9n,
      }),
    ).toBe(9n);
  });

  test('another product type restores the origin unit', () => {
    expect(onchangeServiceFields({ ...base, productType: 'consu', originUomId: 3n })).toBe(3n);
  });
});

describe('getServiceToGeneralMap (:73-79)', () => {
  test('the timesheet policies map to delivery/order and timesheet', () => {
    expect(getServiceToGeneralMap({ ordered_prepaid: ['order', 'manual'] })).toEqual({
      ordered_prepaid: ['order', 'timesheet'],
      delivered_timesheet: ['delivery', 'timesheet'],
    });
  });
});

describe('getOnchangeServicePolicyUpdates (:81-90)', () => {
  test('clears a project or template that does not allow timesheets', () => {
    expect(
      getOnchangeServicePolicyUpdates({
        serviceTracking: 'task_in_project',
        servicePolicy: 'delivered_timesheet',
        projectId: 1n,
        projectAllowTimesheets: false,
        projectTemplateId: null,
        projectTemplateAllowTimesheets: false,
      }),
    ).toEqual({ project_id: false });
    expect(
      getOnchangeServicePolicyUpdates({
        serviceTracking: 'task_in_project',
        servicePolicy: 'delivered_timesheet',
        projectId: null,
        projectAllowTimesheets: false,
        projectTemplateId: 2n,
        projectTemplateAllowTimesheets: false,
      }),
    ).toEqual({ project_template_id: false });
  });

  test('keeps projects that allow timesheets and ignores other policies', () => {
    expect(
      getOnchangeServicePolicyUpdates({
        serviceTracking: 'task_in_project',
        servicePolicy: 'delivered_timesheet',
        projectId: 1n,
        projectAllowTimesheets: true,
        projectTemplateId: null,
        projectTemplateAllowTimesheets: false,
      }),
    ).toEqual({});
    expect(
      getOnchangeServicePolicyUpdates({
        serviceTracking: 'no',
        servicePolicy: 'delivered_timesheet',
        projectId: 1n,
        projectAllowTimesheets: false,
        projectTemplateId: null,
        projectTemplateAllowTimesheets: false,
      }),
    ).toEqual({});
  });
});

describe('isDeliveredTimesheet (product_product.py:10-14)', () => {
  test('a service delivered on timesheets', () => {
    expect(isDeliveredTimesheet({ type: 'service', servicePolicy: 'delivered_timesheet' })).toBe(
      true,
    );
    expect(isDeliveredTimesheet({ type: 'consu', servicePolicy: 'delivered_timesheet' })).toBe(
      false,
    );
    expect(isDeliveredTimesheet({ type: 'service', servicePolicy: 'ordered_prepaid' })).toBe(false);
  });
});

describe('getMasterDataError (product_template.py:114-130, product_product.py:43-58)', () => {
  // Odoo cases: test_delete_master_timesheet_product
  // (test_sale_timesheet_product_product.py and ..._product_template.py).
  test('the master timesheet product cannot be archived, deleted or linked to a company', () => {
    const message = MASTER_TIMESHEET_PRODUCT_ERROR.replace('%(product_name)s', 'Time');
    expect(
      getMasterDataError({ isMasterTimesheetProduct: true, productName: 'Time', archive: true }),
    ).toBe(message);
    expect(
      getMasterDataError({ isMasterTimesheetProduct: true, productName: 'Time', companyId: 1n }),
    ).toBe(message);
    expect(getMasterDataError({ isMasterTimesheetProduct: true, productName: 'Time' })).toBeNull();
    expect(
      getMasterDataError({ isMasterTimesheetProduct: false, productName: 'Other', archive: true }),
    ).toBeNull();
  });
});
