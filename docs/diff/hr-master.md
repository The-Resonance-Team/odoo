# HR master data

## Scope

Odoo 20 `hr.department` and `hr.job` provide HR master data: department
complete and display names, master department and company propagation,
employee counts, hierarchy reads and the parent-store loop guard; job employee
counts, recruiter eligibility and the company/recruitment constraints.

The rewrite's storage already exists (`packages/pkg-db/prisma/models/hr/hr.prisma`):
the `HrDepartment` and `HrJob` tables. Storage is not behavior. This slice adds
the pure behavior in `packages/addon-hr`: one root entry point,
`packages/addon-hr/index.ts`, with `lib/` private. Tests import only that root
file. The addon tier order is declared in `.dependency-cruiser.cjs`: `addon-hr`
sits in tier 2 with `addon-product` and `addon-analytic`, above
`addon-base`/`addon-uom` (tier 1) and below `addon-account`/`addon-stock`
(tier 3).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/hr/models/hr_department.py` and `hr_job.py` unless
stated otherwise).

"Ported" means the pure body is in `addon-hr` and unit-tested; it does not mean
the ORM wiring is ported.

## Method mapping

### `hr.department` (`hr_department.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_display_name` | `38-43` | `computeDepartmentDisplayName` | **Ported**, verified for hierarchical naming (default true) and the `hierarchical_naming=False` branch. The default branch is the ORM `_compute_display_name` over `_rec_name = complete_name` (`:15`). |
| `_search_has_read_access` | `45-51` | none | **Out of scope**: access-rights search. |
| `_search_complete_name` | `53-73` | none | **Out of scope**: search domain construction over the ORM; the complete-name compute is ported. |
| `name_create` | `75-78` | none | **Out of scope**: DML. |
| `_compute_complete_name` | `80-86` | `computeDepartmentCompleteName` | **Ported**, verified for a root, a child, a grandchild chain, an empty parent complete name and an unset one. |
| `_compute_master_department_id` | `88-91` | `computeMasterDepartmentId` | **Ported**, verified for a nested path, a root path and a missing path (null instead of an error on a new record). |
| `_compute_total_employee` | `93-97` | `computeTotalEmployee` | **Ported**, verified with the Odoo multi-company case (`hr/tests/test_hr_department.py:18-27`): 2 employees in the selected company, 3 with both companies. The `_read_group` rows are inputs. |
| `_compute_plan_count` | `99-112` | none | **Out of scope**: `mail.activity.plan` is a mail model. |
| `create` | `114-116` | none | **Out of scope**: DML. |
| `_compute_company_id` | `118-121` | `computeDepartmentCompanyId` | **Ported**, verified with `test_department_company_id` (`hr/tests/test_hr_department.py:29-64`): a parent company is forced on the child, an empty parent company leaves it unchanged, and the grandparent propagates through the chain. |
| `write`, `_update_employee_manager` | `123-151` | none | **Out of scope**: DML. |
| `get_record_default_action`, `action_plan_from_department`, `action_employee_from_department`, `action_open_view_child_departments` | `153-224` | none | **Out of scope**: UI actions. |
| `get_children_department_ids` | `209-214` | `getChildrenDepartmentIds` | **Ported** for the subtree: self and descendants from the parent rows. Odoo's `name` order and the ORM search are the caller's; a cyclic chain is visited once. |
| `get_department_hierarchy` | `226-257` | `getDepartmentHierarchy` | **Ported**, verified for a department with parent and children, a root department and an empty recordset (null for Odoo's `{}`). |

`parent_id` carries `check_company=True` (`:22`), ported as
`checkDepartmentCompany` through `_check_company`
(`odoo/orm/models.py:3351-3441`) and `isCompanyConsistent`
(`_check_company_domain`, `odoo/orm/models.py:3339-3349`). The `_parent_store`
loop guard (`odoo/orm/models.py:4519-4538`) is ported as
`checkDepartmentParent`, verified for a valid parent path, a self parent and a
descendant parent.

### `hr.job` (`hr_job.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_recruiter_domain` | `13-17` | `isRecruiterEligible` | **Ported** as a predicate: the user is set and is not a share user. |
| `_compute_employees` | `56-62` | `computeJobEmployees` | **Ported**, verified for current employees plus target, no employees and a zero target. The `_read_group` count is an input and already applies the active test to archived employees. |
| `create` | `64-67` | none | **Out of scope**: DML and mail subscription context. |
| `write` | `69-72` | none | **Out of scope**: DML and history divergence. |
| `_name_company_uniq` | `47-50` | `checkJobNameUnique` | **Ported**, verified for a duplicate, another department, another company, another name and two rows without a department (SQL NULLs are distinct). |
| `_no_of_recruitment_positive` | `51-54` | `checkJobRecruitmentCount` | **Ported**, verified for a negative target (Odoo message), zero, a positive target and NULL. |

`company_id` is required (`:43`) and `department_id`/`recruiter_id` carry
`check_company=True` (`:42`, `:31-41`), ported as `checkJobCompany`. `hr.job`
declares no display-name compute: `display_name` is the ORM default over
`_rec_name = name`.

## Verified versus unknown

**Verified** by `packages/addon-hr/tests/` (58 tests across three files): the
listed pure cases of department complete and display names, master department,
company propagation and consistency, employee counts, subtree reads and
hierarchy payloads, the parent-store loop guard; job employee counts, recruiter
eligibility and the name-uniqueness, recruitment-count and company constraints.
Expected values are transcribed from the Odoo source; the employee-count and
company-propagation cases also follow the cited Odoo tests. No differential run
against a live Odoo is included in this slice.

**Unknown**: ORM compute/store/depends wiring and recompute triggers,
multi-record recordsets, context and company-dependent values, active-record
filtering in the searches, `parent_path` maintenance, access rules,
translations (the `name` columns are jsonb in the rewrite), SQL constraints and
unique indexes, mail/chatter, DML, UI actions and endpoints.

Evidence: `odoo-old/addons/hr/models/{hr_department,hr_job}.py`,
`odoo-old/addons/hr/tests/{test_hr_department,test_multi_company}.py`,
`odoo-old/odoo/orm/models.py`, the HR schema in
`packages/pkg-db/prisma/models/hr/hr.prisma` and the tests under
`packages/addon-hr/tests/`.

## Intentional differences

- Odoo's empty recordset or `False` many2one is `null`; ids are opaque
  `bigint` values.
- Checks return a boolean or a short message instead of raising
  `UserError`/`ValidationError`; the port's messages are descriptors, not
  Odoo's full translated report.
- `_read_group` and `search` results are inputs, not ORM calls.
- `getChildrenDepartmentIds` returns traversal order, not Odoo's
  `_order = name`.
- `getDepartmentHierarchy` returns `null` for an empty recordset where Odoo
  returns `{}`.
- `computeMasterDepartmentId` returns `null` for a missing `parent_path` where
  Odoo would fail on a new record.
- `checkJobNameUnique` follows the PostgreSQL NULL-distinct semantics of the
  unique index.