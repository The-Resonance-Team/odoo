import { describe, expect, test } from 'bun:test';

import { computeSaleWarningText } from '../index';

// Odoo 20 source: sale_project/models/project_project.py:95-109 and
// sale_project/tests/test_sale_warning.py. The Odoo test expects:
//   partner_warning = "Partner With Warning - Highly infectious disease"
//   child_partner_warning =
//     "Partner With Warning, Invoice - Slightly infectious disease\n"
//     "Partner With Warning - Highly infectious disease"

const parent = {
  name: 'Partner With Warning',
  displayName: 'Partner With Warning',
  parent: null,
  saleWarnMsg: 'Highly infectious disease',
};
const child = {
  name: 'Partner With Warning, Invoice',
  displayName: 'Partner With Warning, Invoice',
  parent,
  saleWarnMsg: 'Slightly infectious disease',
};

describe('computeSaleWarningText (project_project.py:95-109)', () => {
  test('the partner warning is shown', () => {
    expect(computeSaleWarningText(true, parent)).toBe(
      'Partner With Warning - Highly infectious disease',
    );
  });

  test('a child warning comes before its parent warning', () => {
    expect(computeSaleWarningText(true, child)).toBe(
      'Partner With Warning, Invoice - Slightly infectious disease\n' +
        'Partner With Warning - Highly infectious disease',
    );
  });

  test('a missing name falls back to the display name', () => {
    expect(computeSaleWarningText(true, { ...parent, name: null })).toBe(
      'Partner With Warning - Highly infectious disease',
    );
  });

  test('without the warning group nothing is shown', () => {
    expect(computeSaleWarningText(false, child)).toBe('');
  });

  test('without a partner nothing is shown', () => {
    expect(computeSaleWarningText(true, null)).toBe('');
  });

  test('a parent without a message adds nothing', () => {
    expect(
      computeSaleWarningText(true, { ...child, parent: { ...parent, saleWarnMsg: null } }),
    ).toBe('Partner With Warning, Invoice - Slightly infectious disease');
  });
});
