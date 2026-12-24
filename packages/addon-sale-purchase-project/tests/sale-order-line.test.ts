import { describe, expect, test } from 'bun:test';

import { applyProjectAnalyticDistribution, applyProjectToPurchaseOrderValues } from '../index';

// Odoo 20 source: odoo-old/addons/sale_purchase_project/models/sale_order_line.py.
//   _purchase_service_prepare_line_values  :9-14
//   _purchase_service_prepare_order_values :16-20
// Odoo test: tests/test_sale_purchase_project.py
//   test_pol_analytic_distribution :13-46

const baseLineValues = {
  name: 'Subcontracted service',
  product_id: 7n,
  product_qty: 1,
  order_id: 3n,
};

const projectDistribution = { '42': 100 };
const lineDistribution = { '99': 100 };

describe('applyProjectAnalyticDistribution (_purchase_service_prepare_line_values, :9-14)', () => {
  test('falls back to the project distribution when the SO line has none (:12-13)', () => {
    // Odoo test:45 — purchase_line1.analytic_distribution from the project's plan account
    const values = applyProjectAnalyticDistribution({
      purchaseLineValues: baseLineValues,
      lineAnalyticDistribution: {},
      projectAnalyticDistribution: projectDistribution,
    });
    expect(values.analytic_distribution).toEqual(projectDistribution);
    expect(values).toMatchObject(baseLineValues);
  });

  test('treats a null line distribution as unset', () => {
    const values = applyProjectAnalyticDistribution({
      purchaseLineValues: baseLineValues,
      lineAnalyticDistribution: null,
      projectAnalyticDistribution: projectDistribution,
    });
    expect(values.analytic_distribution).toEqual(projectDistribution);
  });

  test('keeps the SO line distribution when both are set (:12)', () => {
    // Odoo test:46 — purchase_line2.analytic_distribution from SO line 2
    const values = applyProjectAnalyticDistribution({
      purchaseLineValues: { ...baseLineValues, analytic_distribution: lineDistribution },
      lineAnalyticDistribution: lineDistribution,
      projectAnalyticDistribution: projectDistribution,
    });
    expect(values.analytic_distribution).toEqual(lineDistribution);
  });

  test('adds no distribution key when neither the line nor the project has one', () => {
    const values = applyProjectAnalyticDistribution({
      purchaseLineValues: baseLineValues,
      lineAnalyticDistribution: {},
      projectAnalyticDistribution: {},
    });
    expect(values).toEqual(baseLineValues);
    expect('analytic_distribution' in values).toBe(false);
  });

  test('handles an empty project distribution from _get_analytic_distribution()', () => {
    const values = applyProjectAnalyticDistribution({
      purchaseLineValues: baseLineValues,
      projectAnalyticDistribution: null,
    });
    expect(values).toEqual(baseLineValues);
  });

  test('does not mutate the base values or share the distribution object', () => {
    const base = { ...baseLineValues };
    const project = { ...projectDistribution };
    const values = applyProjectAnalyticDistribution({
      purchaseLineValues: base,
      projectAnalyticDistribution: project,
    });
    expect(base).toEqual(baseLineValues);
    expect(values.analytic_distribution).not.toBe(project);
  });
});

describe('applyProjectToPurchaseOrderValues (_purchase_service_prepare_order_values, :16-20)', () => {
  const baseOrderValues = {
    partner_id: 11n,
    origin: 'SO001',
    dest_address_id: false,
  };

  test('adds project_id from the sale order (:19)', () => {
    const values = applyProjectToPurchaseOrderValues({
      orderValues: baseOrderValues,
      projectId: 42n,
    });
    expect(values).toEqual({ ...baseOrderValues, project_id: 42n });
  });

  test('uses False for an empty project many2one, like Odoo', () => {
    const values = applyProjectToPurchaseOrderValues({
      orderValues: baseOrderValues,
      projectId: null,
    });
    expect(values.project_id).toBe(false);
  });

  test('overrides an existing project_id and does not mutate super() values (:18-19)', () => {
    const base = { ...baseOrderValues, project_id: 1n };
    const values = applyProjectToPurchaseOrderValues({
      orderValues: base,
      projectId: 42n,
    });
    expect(values.project_id).toBe(42n);
    expect(base.project_id).toBe(1n);
  });
});
