// Pure port of Odoo 20 hr.department master-data behavior.
// Source: odoo-old/addons/hr/models/hr_department.py (pinned 67611077d3ee).
// Recordsets, ORM context, cache, mail and SQL stay in the caller: these
// functions only decide a value, build a plain structure or return the
// message Odoo would raise.

import { isCompanyConsistent } from './company-check';

export interface DepartmentCompleteNameValues {
  readonly name: string;
  readonly parentId: bigint | null;
  /** `parent_id.complete_name`; used when `parentId` is set. */
  readonly parentCompleteName?: string | null;
}

/**
 * `_compute_complete_name` (hr_department.py:80-86): a department with a
 * parent is `parent.complete_name / name`, a root is its name. An unset parent
 * complete name is formatted as the empty string (Odoo's Char default is
 * `False`, which `%s` renders as "False").
 */
export function computeDepartmentCompleteName(values: DepartmentCompleteNameValues): string {
  if (values.parentId != null) {
    return `${values.parentCompleteName ?? ''} / ${values.name}`;
  }
  return values.name;
}

export interface DepartmentDisplayNameValues {
  readonly name: string;
  readonly completeName: string;
}

export interface DepartmentDisplayNameOptions {
  /** Context key `hierarchical_naming`; Odoo defaults to true (:40). */
  readonly hierarchicalNaming?: boolean;
}

/**
 * `_compute_display_name` (hr_department.py:38-43): hierarchical naming keeps
 * the complete name; `hierarchical_naming=False` uses the plain name. The
 * default branch is the ORM `_compute_display_name` over `_rec_name =
 * complete_name` (:15).
 */
export function computeDepartmentDisplayName(
  values: DepartmentDisplayNameValues,
  options: DepartmentDisplayNameOptions = {},
): string {
  return (options.hierarchicalNaming ?? true) ? values.completeName : values.name;
}

/**
 * `_compute_master_department_id` (hr_department.py:88-91): the first id of
 * `parent_path` is the master department. A new record has no parent path; the
 * port returns null where Odoo would fail on an empty string.
 */
export function computeMasterDepartmentId(parentPath: string | null | undefined): bigint | null {
  const root = parentPath?.split('/')[0];
  return root ? BigInt(root) : null;
}

export interface DepartmentCompanyValues {
  /** `parent_id.company_id`. */
  readonly parentCompanyId?: bigint | null;
  /**
   * The current `company_id`: the compute is readonly=False and only assigns
   * when the parent has a company.
   */
  readonly currentCompanyId?: bigint | null;
}

/**
 * `_compute_company_id` (hr_department.py:118-121): a parent company is
 * forced on the child; an empty parent company leaves the child unchanged.
 * The compute is recursive, so the caller applies it parent first.
 */
export function computeDepartmentCompanyId(values: DepartmentCompanyValues): bigint | null {
  if (values.parentCompanyId != null) {
    return values.parentCompanyId;
  }
  return values.currentCompanyId ?? null;
}

export interface DepartmentEmployee {
  readonly departmentId: bigint | null;
  readonly companyId: bigint | null;
}

/**
 * `_compute_total_employee` (hr_department.py:93-97): the `_read_group` counts
 * employees whose department is in `self` and whose company is in the current
 * companies; a department without employees counts 0.
 *
 * `employees` is the plain row set the `_read_group` aggregates.
 */
export function computeTotalEmployee(
  departmentIds: readonly bigint[],
  employees: readonly DepartmentEmployee[],
  allowedCompanyIds: readonly bigint[],
): ReadonlyMap<bigint, number> {
  const departments = new Set(departmentIds);
  const companies = new Set(allowedCompanyIds);
  const counts = new Map<bigint, number>(departmentIds.map((id) => [id, 0]));
  for (const employee of employees) {
    if (employee.departmentId == null || !departments.has(employee.departmentId)) {
      continue;
    }
    if (employee.companyId == null || !companies.has(employee.companyId)) {
      continue;
    }
    counts.set(employee.departmentId, (counts.get(employee.departmentId) ?? 0) + 1);
  }
  return counts;
}

export interface DepartmentRef {
  readonly id: bigint;
  readonly parentId: bigint | null;
}

/**
 * `get_children_department_ids` (hr_department.py:209-214): `self` and every
 * descendant, the `child_of` operator. The ORM search is replaced by the
 * department rows; the port returns traversal order (Odoo orders by `name`,
 * :14) and visits a cyclic parent chain once.
 */
export function getChildrenDepartmentIds(
  rootIds: readonly bigint[],
  departments: readonly DepartmentRef[],
): bigint[] {
  const childrenByParent = new Map<bigint, bigint[]>();
  for (const department of departments) {
    if (department.parentId == null) {
      continue;
    }
    const children = childrenByParent.get(department.parentId) ?? [];
    children.push(department.id);
    childrenByParent.set(department.parentId, children);
  }
  const result: bigint[] = [];
  const visited = new Set<bigint>();
  const stack = [...rootIds].reverse();
  while (stack.length > 0) {
    const id = stack.pop() as bigint;
    if (visited.has(id)) {
      continue;
    }
    visited.add(id);
    result.push(id);
    const children = childrenByParent.get(id) ?? [];
    for (let index = children.length - 1; index >= 0; index -= 1) {
      stack.push(children[index]);
    }
  }
  return result;
}

export interface DepartmentHierarchyNode {
  readonly id: bigint;
  readonly name: string;
  /** `total_employee`. */
  readonly employees: number;
}

export interface DepartmentHierarchyInput {
  readonly department: DepartmentHierarchyNode | null;
  readonly parent?: DepartmentHierarchyNode | null;
  readonly children?: readonly DepartmentHierarchyNode[];
}

export interface DepartmentHierarchy {
  readonly parent: DepartmentHierarchyNode | false;
  readonly self: DepartmentHierarchyNode;
  readonly children: DepartmentHierarchyNode[];
}

/**
 * `get_department_hierarchy` (hr_department.py:226-257): the hierarchy widget
 * payload, parent and direct children included. An empty recordset is `{}` in
 * Odoo; the port returns null.
 */
export function getDepartmentHierarchy(
  input: DepartmentHierarchyInput,
): DepartmentHierarchy | null {
  if (input.department == null) {
    return null;
  }
  return {
    parent: input.parent ?? false,
    self: input.department,
    children: [...(input.children ?? [])],
  };
}

/**
 * `_parent_store_update` loop guard (odoo/orm/models.py:4519-4538): a record
 * cannot become a child of itself or of one of its own sub-items, judged by
 * the new parent's `parent_path`.
 */
export function checkDepartmentParent(
  departmentId: bigint,
  parentParentPath: string | null | undefined,
): string | null {
  if (!parentParentPath) {
    return null;
  }
  const ancestorIds = parentParentPath
    .split('/')
    .filter((label) => label !== '')
    .map((label) => BigInt(label));
  if (ancestorIds.includes(departmentId)) {
    return "You are creating a loop in your 'Department' records. A record cannot be a child of itself or one of its own sub-items. Please select a different parent.";
  }
  return null;
}

export interface DepartmentCompanyCheckValues {
  readonly companyId: bigint | null;
  /** `parent_id.company_id`; omit when there is no parent. */
  readonly parentCompanyId?: bigint | null;
}

/**
 * `check_company=True` on `parent_id` (hr_department.py:22), through
 * `_check_company` (odoo/orm/models.py:3351-3441). The port returns a short
 * descriptor instead of Odoo's full UserError report; the caller raises.
 */
export function checkDepartmentCompany(values: DepartmentCompanyCheckValues): string | null {
  if (
    values.parentCompanyId !== undefined &&
    !isCompanyConsistent(values.companyId, values.parentCompanyId)
  ) {
    return 'The parent department belongs to another company.';
  }
  return null;
}
