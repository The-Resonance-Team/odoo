# HR maintenance

Status of the `hr_maintenance` extension slice: the HR parts of
`maintenance.equipment`, `maintenance.request`, `hr.employee`,
`hr.employee.public` and the employee departure cleanup. Reference: Odoo 20.0
at `67611077d3ee`.

The behavior lives in `packages/addon-hr-maintenance` (entry point `index.ts`,
implementation private under `lib/`). The addon tier is declared in
`.dependency-cruiser.cjs` (tier 4, a peer of `addon-hr-fleet`, above
`addon-maintenance` and `addon-hr`).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`.

## maintenance.equipment (`equipment.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_assign_fields` | `60-61` | `getAssignFields` | **Ported**: the base fields plus `employee_id` and `department_id`. |
| `_compute_is_assigned` | `18-22` | `computeIsAssignedFromFields` | **Ported**: any truthy assign field (the HR override does not include the base owner). |
| `_get_owner_methods_by_equipment_assign_to` + `_compute_owner` | `63-69`, maintenance.py:172-180 | `computeOwnerUserId` | **Ported**: employee and department choose their user (current user as fallback), `other` the current user, no selection keeps the stored owner. |
| `_get_assignment_handlers_by_equipment_assign_to` | `71-83` | `computeAssignmentHandlerValues` | **Ported**: employee keeps only `employee_id`, department only `department_id`, the base handler keeps every set field. `assign_date` stays with the caller. |
| `_track_log_get_default_subtype` | `54-58` | `getTrackLogDefaultSubtypeId` | **Ported**: an employee or department change on an assigned equipment uses the assignment subtype. |
| `_search_is_assigned` | `85-92` | `searchIsAssignedDomain` | **Ported**: assigned is the OR of the fields set, unassigned their AND, other operators are NotImplemented. |
| `create` / `write` subscriptions | `24-52` | - | **Out of scope**: chatter subscriptions (the partner ids are the caller's). |

## maintenance.request

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_default_employee_get` | `98-99` | `getDefaultEmployeeId` | **Ported**: the current user's employee. |
| `_compute_owner` | `105-111` | `computeRequestOwnerUserId` | **Ported**: the employee's user when the equipment is assigned to an employee, else empty. |
| `create` / `write` subscriptions | `113-127` | `getSubscribedPartnerIds` | **Ported** for the partner list; the chatter stays in the caller. |
| `message_new` | `129-140` | `getMessageNewEmployeeId` | **Ported** for the decision: a known normalized author email lets the current user's employee fill the value (Odoo reads `env.user`, not the author). Email normalization and the search stay in the caller. |
| `equipment_id` domain | `103` | - | **Out of scope**: a field domain. |

## hr.employee / hr.employee.public

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `equipment_ids` / `equipment_count` | hr_employee.py:7-8, hr_employee_public.py:9 | `computeEquipmentCount` | **Ported** for the count (the one2many length and the related read); the fields are storage. |

## hr.employee.departure

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `action_register` | `9-30` | `planDepartureEquipmentCleanup` | **Ported** as a plan: the employee message (singular reads the first departure's employee, as Odoo's `self.employee_id.name` does), one message per equipment and the final unassignment. Evidence: `tests/test_employee_departure_maintenance.py:10-29`. The `message_post` and the write stay in the caller. |

## publisher warranty activity filter (`update.py`)

`update.py` extends `publisher_warranty.contract`, not an equipment update
wizard; the issue wording was stale. Odoo's `test_update.py` covers the
resulting light-user count.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_activity_filters` | `10-16` | - | **Out of scope**: it appends a raw SQL EXISTS to a list of SQL fragments. |

## Unknown

- Runtime parity with Odoo: no differential run against a live Odoo is
  included in this slice.
- Translations: the message strings are English and not translated.
- ORM compute/store/depends wiring, searches, chatter, views, security and DML.

## Intentional differences

- Odoo's `False` is `null` (many2one ids, numbers); ids are `bigint`.
- Message texts are returned as plain strings; `message_post` is the caller's.
- The domain is returned as a leaf list; the ORM domain is the caller's.

Evidence: `odoo-old/addons/hr_maintenance/models/`,
`odoo-old/addons/hr_maintenance/tests/`,
`odoo-old/addons/maintenance/models/maintenance.py`.