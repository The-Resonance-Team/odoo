// Odoo 20 source: odoo-old/addons/crm_sale_project/models/crm_lead.py:37-83
// (_get_project_create_from_lead_context and action_create_project). Odoo case:
// addons/crm_sale_project/tests/test_crm_sale_project.py
// test_sale_order_project_opportunity_link uses the action context to create
// projects and expects them linked to the opportunity.
import { describe, expect, test } from 'bun:test';

import {
  computeCreateProjectAction,
  computeProjectCreateContext,
  CREATE_PROJECT_ACTION_NAME,
  selectProjectCreateSaleLine,
  type LeadSaleLine,
} from '../index';

function line(overrides: Partial<LeadSaleLine> = {}): LeadSaleLine {
  return { id: 1n, orderId: 10n, isService: true, qtyDeliveredMethod: 'manual', ...overrides };
}

const baseInput = {
  leadId: 7n,
  companyId: 1n,
  partnerId: 3n,
  orderIds: [10n, 11n],
  saleLines: [],
};

describe('selectProjectCreateSaleLine (crm_lead.py:40-55)', () => {
  test('timesheets wins over milestones and manual', () => {
    const selected = selectProjectCreateSaleLine(
      [
        line({ id: 1n, qtyDeliveredMethod: 'manual' }),
        line({ id: 2n, qtyDeliveredMethod: 'milestones' }),
        line({ id: 3n, qtyDeliveredMethod: 'timesheets' }),
      ],
      [10n],
    );
    expect(selected?.id).toBe(3n);
  });

  test('milestones wins over manual when no timesheets line exists', () => {
    const selected = selectProjectCreateSaleLine(
      [
        line({ id: 1n, qtyDeliveredMethod: 'manual' }),
        line({ id: 2n, qtyDeliveredMethod: 'milestones' }),
      ],
      [10n],
    );
    expect(selected?.id).toBe(2n);
  });

  test('the first line of the chosen group in recordset order is taken', () => {
    const selected = selectProjectCreateSaleLine(
      [
        line({ id: 4n, qtyDeliveredMethod: 'timesheets' }),
        line({ id: 5n, qtyDeliveredMethod: 'timesheets' }),
      ],
      [10n],
    );
    expect(selected?.id).toBe(4n);
  });

  test('non-service lines, other methods and other orders are ignored', () => {
    expect(
      selectProjectCreateSaleLine(
        [
          line({ id: 1n, isService: false }),
          line({ id: 2n, qtyDeliveredMethod: 'stock' }),
          line({ id: 3n, orderId: 99n }),
        ],
        [10n],
      ),
    ).toBeNull();
  });
});

describe('computeProjectCreateContext (crm_lead.py:37-70)', () => {
  test('the selected sale line sets the reinvoiced order and sale line', () => {
    expect(
      computeProjectCreateContext({
        ...baseInput,
        saleLines: [
          line({ id: 21n, orderId: 11n, qtyDeliveredMethod: 'timesheets' }),
          line({ id: 22n, orderId: 10n, qtyDeliveredMethod: 'manual' }),
        ],
      }),
    ).toEqual({
      default_company_id: 1n,
      default_lead_id: 7n,
      default_partner_id: 3n,
      default_allow_billable: true,
      default_reinvoiced_sale_order_id: 11n,
      default_sale_line_id: 21n,
      lead_company_id: 1n,
    });
  });

  test('without a sale line the first order is the reinvoiced one', () => {
    // test_project_links_sale_order_when_created_after_so: the project created
    // from the lead action is linked to the sale order made before it.
    expect(computeProjectCreateContext(baseInput)).toEqual({
      default_company_id: 1n,
      default_lead_id: 7n,
      default_partner_id: 3n,
      default_allow_billable: true,
      default_reinvoiced_sale_order_id: 10n,
      default_sale_line_id: null,
      lead_company_id: 1n,
    });
  });

  test('without orders or partner the defaults are empty', () => {
    expect(
      computeProjectCreateContext({
        leadId: 7n,
        companyId: null,
        partnerId: null,
        orderIds: [],
        saleLines: [],
      }),
    ).toEqual({
      default_company_id: null,
      default_lead_id: 7n,
      default_partner_id: null,
      default_allow_billable: true,
      default_reinvoiced_sale_order_id: null,
      default_sale_line_id: null,
      lead_company_id: null,
    });
  });
});

describe('computeCreateProjectAction (crm_lead.py:72-83)', () => {
  test('names the action and adds default_name to the lead context', () => {
    expect(computeCreateProjectAction({ ...baseInput, leadName: 'Big deal' })).toEqual({
      name: CREATE_PROJECT_ACTION_NAME,
      context: {
        default_company_id: 1n,
        default_lead_id: 7n,
        default_partner_id: 3n,
        default_allow_billable: true,
        default_reinvoiced_sale_order_id: 10n,
        default_sale_line_id: null,
        lead_company_id: 1n,
        default_name: 'Big deal',
      },
    });
  });
});
