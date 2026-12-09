import { describe, expect, test } from 'bun:test';

import {
  checkDepartmentCompany,
  checkDepartmentParent,
  computeDepartmentCompanyId,
  computeDepartmentCompleteName,
  computeDepartmentDisplayName,
  computeMasterDepartmentId,
  isCompanyConsistent,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr/models/hr_department.py.
// _compute_display_name: :38-43, _compute_complete_name: :80-86,
// _compute_master_department_id: :88-91, _compute_company_id: :118-121.
// Company checks: parent_id check_company (:22) through
// odoo/orm/models.py:3351-3441; parent-store loop guard: models.py:4519-4538.

describe('computeDepartmentCompleteName (_compute_complete_name, :80-86)', () => {
  test('a root department is named by its name', () => {
    expect(computeDepartmentCompleteName({ name: 'Sales', parentId: null })).toBe('Sales');
  });

  test('a child appends to its parent complete name', () => {
    // :84: complete_name = '%s / %s' % (parent.complete_name, name).
    expect(
      computeDepartmentCompleteName({
        name: 'Europe',
        parentId: 1n,
        parentCompleteName: 'Sales',
      }),
    ).toBe('Sales / Europe');
  });

  test('a grandchild chain is root first', () => {
    // The compute is declared recursive=True (:19); the caller applies it up the chain.
    const europe = computeDepartmentCompleteName({
      name: 'Europe',
      parentId: 1n,
      parentCompleteName: 'Sales',
    });
    expect(
      computeDepartmentCompleteName({
        name: 'France',
        parentId: 2n,
        parentCompleteName: europe,
      }),
    ).toBe('Sales / Europe / France');
  });

  test('an empty parent complete name keeps the separator', () => {
    // :84 formats unconditionally when parent_id is set.
    expect(
      computeDepartmentCompleteName({
        name: 'Child',
        parentId: 1n,
        parentCompleteName: '',
      }),
    ).toBe(' / Child');
  });

  test('an unset parent complete name is the empty string', () => {
    expect(computeDepartmentCompleteName({ name: 'Child', parentId: 1n })).toBe(' / Child');
  });
});

describe('computeDepartmentDisplayName (_compute_display_name, :38-43)', () => {
  test('hierarchical naming defaults to the complete name', () => {
    // :40: context.get('hierarchical_naming', True) then super() over _rec_name (:15).
    expect(
      computeDepartmentDisplayName({
        name: 'France',
        completeName: 'Sales / Europe / France',
      }),
    ).toBe('Sales / Europe / France');
  });

  test('hierarchical_naming false uses the plain name', () => {
    // :42-43: record.display_name = record.name.
    expect(
      computeDepartmentDisplayName(
        { name: 'France', completeName: 'Sales / Europe / France' },
        { hierarchicalNaming: false },
      ),
    ).toBe('France');
  });
});

describe('computeMasterDepartmentId (_compute_master_department_id, :88-91)', () => {
  test('the first segment of parent_path is the master department', () => {
    // :91: int(parent_path.split('/')[0]).
    expect(computeMasterDepartmentId('1/3/7/')).toBe(1n);
  });

  test('a root department is its own master', () => {
    expect(computeMasterDepartmentId('5/')).toBe(5n);
  });

  test('a missing parent path has no master', () => {
    // A new record has parent_path unset; the port returns null.
    expect(computeMasterDepartmentId(null)).toBeNull();
    expect(computeMasterDepartmentId('')).toBeNull();
  });
});

describe('computeDepartmentCompanyId (_compute_company_id, :118-121)', () => {
  // Odoo case: hr/tests/test_hr_department.py:29-64 (test_department_company_id).
  const companyA = 10n;
  const companyB = 20n;

  test('a parent company is forced on the child', () => {
    expect(
      computeDepartmentCompanyId({
        parentCompanyId: companyA,
        currentCompanyId: companyB,
      }),
    ).toBe(companyA);
  });

  test('an empty parent company leaves the child company unchanged', () => {
    // :120: the assignment only happens when parent.company_id is set.
    expect(
      computeDepartmentCompanyId({
        parentCompanyId: null,
        currentCompanyId: companyB,
      }),
    ).toBe(companyB);
  });

  test('no parent leaves the child company unchanged', () => {
    expect(computeDepartmentCompanyId({ currentCompanyId: companyB })).toBe(companyB);
  });

  test('the recursive chain propagates the grandparent company', () => {
    // Parent recomputed first, then child (test_hr_department.py:51-64).
    const parent = computeDepartmentCompanyId({
      parentCompanyId: companyA,
      currentCompanyId: null,
    });
    expect(
      computeDepartmentCompanyId({
        parentCompanyId: parent,
        currentCompanyId: companyB,
      }),
    ).toBe(companyA);
  });
});

describe('checkDepartmentParent (_parent_store_update loop guard, models.py:4519-4538)', () => {
  test('a valid parent path is accepted', () => {
    // Parent 3 is under 1/2, so 5 can become its child.
    expect(checkDepartmentParent(5n, '1/2/3/')).toBeNull();
  });

  test('a department cannot be its own parent', () => {
    // :4533-4538: the parent path contains the record itself.
    expect(checkDepartmentParent(5n, '1/5/')).toBe(
      "You are creating a loop in your 'Department' records. A record cannot be a child of itself or one of its own sub-items. Please select a different parent.",
    );
  });

  test('a department cannot be a child of its descendant', () => {
    // 5 is an ancestor of its would-be parent 3.
    expect(checkDepartmentParent(5n, '1/5/3/')).toContain('creating a loop');
  });

  test('a root department with no parent has nothing to check', () => {
    expect(checkDepartmentParent(5n, null)).toBeNull();
  });
});

describe('checkDepartmentCompany (parent_id check_company, :22)', () => {
  test('a parent in the same company is consistent', () => {
    expect(checkDepartmentCompany({ companyId: 10n, parentCompanyId: 10n })).toBeNull();
  });

  test('a parent in another company is rejected', () => {
    expect(checkDepartmentCompany({ companyId: 10n, parentCompanyId: 20n })).toBe(
      'The parent department belongs to another company.',
    );
  });

  test('a parent without a company is allowed', () => {
    // _check_company_domain: company_id in [record.company_id, False].
    expect(checkDepartmentCompany({ companyId: 10n, parentCompanyId: null })).toBeNull();
  });

  test('no parent is not checked', () => {
    expect(checkDepartmentCompany({ companyId: 10n })).toBeNull();
  });

  test('a department without a company only accepts a parent without one', () => {
    expect(checkDepartmentCompany({ companyId: null, parentCompanyId: null })).toBeNull();
    expect(checkDepartmentCompany({ companyId: null, parentCompanyId: 10n })).toBe(
      'The parent department belongs to another company.',
    );
  });
});

describe('isCompanyConsistent (_check_company_domain, models.py:3339-3349)', () => {
  test('unset matches only unset', () => {
    expect(isCompanyConsistent(null, null)).toBe(true);
    expect(isCompanyConsistent(null, 10n)).toBe(false);
  });

  test('a set company accepts itself or an unset related company', () => {
    expect(isCompanyConsistent(10n, null)).toBe(true);
    expect(isCompanyConsistent(10n, 10n)).toBe(true);
    expect(isCompanyConsistent(10n, 20n)).toBe(false);
  });
});
