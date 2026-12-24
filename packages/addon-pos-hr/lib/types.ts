// Shared plain-value types for the pos_hr port. Odoo ids are bigint here;
// frontend numeric ids are accepted where sessionStorage/JSON values are read.

export type Id = bigint;

/** The role values computed by hr.employee._load_pos_data_read. */
export type EmployeeRole = 'supervised' | 'restrictive' | 'cashier' | 'manager' | 'none';

/** The user role flag set for employees whose own user is a POS manager. */
export type UserRole = 'admin' | null;

export const EMPLOYEE_ROLES = ['supervised', 'restrictive', 'cashier', 'manager'] as const;
