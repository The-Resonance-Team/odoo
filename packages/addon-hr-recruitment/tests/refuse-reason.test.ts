import { describe, expect, test } from 'bun:test';
import {
  getRefuseReasonTemplateDomain,
  REFUSE_REASON_DEFAULT_ACTIVE,
  REFUSE_REASON_DEFAULT_SEQUENCE,
  resolveRefuseReasonTemplate,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment/models/hr_applicant_refuse_reason.py
//   sequence/name/template/active :12-15.
// Consumer: odoo-old/addons/hr_recruitment/wizard/applicant_refuse_reason.py
//   _compute_template_id :92-98.
// Odoo case: tests/test_recruitment.py:631-658
//   test_default_template_applicant_refuse_reason_when_archived.

describe('getRefuseReasonTemplateDomain (template_id domain, :14)', () => {
  test('the template must target hr.applicant', () => {
    expect(getRefuseReasonTemplateDomain()).toEqual({
      field: 'model',
      operator: '=',
      value: 'hr.applicant',
    });
  });
});

describe('resolveRefuseReasonTemplate (wizard _compute_template_id, :92-98)', () => {
  test('an active template is linked', () => {
    expect(resolveRefuseReasonTemplate({ templateId: 12n, templateActive: true })).toBe(12n);
  });

  test('an archived template is not linked (test_recruitment.py:631-658)', () => {
    expect(resolveRefuseReasonTemplate({ templateId: 12n, templateActive: false })).toBeNull();
  });

  test('a refuse reason without a template links nothing', () => {
    expect(resolveRefuseReasonTemplate({ templateId: null, templateActive: true })).toBeNull();
  });
});

describe('refuse reason defaults', () => {
  test('sequence is 10 and active is true', () => {
    expect(REFUSE_REASON_DEFAULT_SEQUENCE).toBe(10);
    expect(REFUSE_REASON_DEFAULT_ACTIVE).toBe(true);
  });
});
