import { describe, expect, test } from 'bun:test';

import { computeMigrationProgress, computeResModelName, hasAttachmentRelation } from '../index';

// Odoo 20 source: odoo-old/addons/cloud_storage_migration/models/cloud_storage_migration_report.py
//   _compute_res_model_name :68-73, _compute_has_attachment_rel :75-80, get_progress :94-98

describe('computeResModelName', () => {
  test('names the model and appends its technical name', () => {
    const names = new Map([['res.partner', 'Contact']]);
    expect(computeResModelName('res.partner', names)).toBe('Contact (res.partner)');
  });

  test('an ir.model without a name is unknown', () => {
    expect(computeResModelName('x.model', new Map())).toBe('unknown (x.model)');
  });
});

describe('hasAttachmentRelation', () => {
  test('a relational field to ir.attachment counts', () => {
    expect(hasAttachmentRelation([{ relational: true, comodelName: 'ir.attachment' }])).toBe(true);
  });

  test('a relational field to another model does not count', () => {
    expect(hasAttachmentRelation([{ relational: true, comodelName: 'res.partner' }])).toBe(false);
  });

  test('a non-relational field does not count even with the comodel name', () => {
    expect(hasAttachmentRelation([{ relational: false, comodelName: 'ir.attachment' }])).toBe(
      false,
    );
  });

  test('a model without fields does not count', () => {
    expect(hasAttachmentRelation([])).toBe(false);
  });
});

describe('computeMigrationProgress', () => {
  test('nothing migrated is zero', () => {
    expect(computeMigrationProgress(0, 200)).toBe(0);
    expect(computeMigrationProgress(null, null)).toBe(0);
  });

  test('is the percentage of the maximum', () => {
    expect(computeMigrationProgress(50, 200)).toBe(25);
    expect(computeMigrationProgress(1, 3)).toBe(33);
    expect(computeMigrationProgress(100, 100)).toBe(100);
  });

  test('the maximum falls back to 1 when unset', () => {
    expect(computeMigrationProgress(5, 0)).toBe(100);
  });

  test('a minimum above the maximum is capped at 100', () => {
    expect(computeMigrationProgress(300, 1)).toBe(100);
    expect(computeMigrationProgress(3, 2)).toBe(100);
  });
});
