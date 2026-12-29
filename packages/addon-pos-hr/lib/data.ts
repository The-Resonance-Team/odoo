// Pure POS data-loading field/model lists.
// Source: odoo-old/addons/pos_hr/models/hr_employee.py:21-29,
// models/product_product.py, static/src/app/models/data_service_options.js.

export const POS_HR_EMPLOYEE_FIELDS = ['name', 'user_id', 'work_contact_id'] as const;

/** hr_employee._load_pos_data_fields (models/hr_employee.py:21-23). */
export function loadHrEmployeePosFields(): string[] {
  return [...POS_HR_EMPLOYEE_FIELDS];
}

/**
 * hr_employee.load_pos_data_force_loading (models/hr_employee.py:25-29):
 * employees are always reloaded at POS start so role changes are visible.
 */
export function shouldForceLoadHrEmployeePosData(): boolean {
  return true;
}

/**
 * product_product._load_pos_data_fields (models/product_product.py:7-11):
 * append all_product_tag_ids to the parent field list.
 */
export function appendProductTagField(baseFields: readonly string[]): string[] {
  return [...baseFields, 'all_product_tag_ids'];
}

/** DataServiceOptions.uniqueModels patch (data_service_options.js:4-8). */
export const POS_HR_UNIQUE_MODELS = ['hr.employee'] as const;

export function extendUniquePosModels(baseModels: readonly string[]): string[] {
  return [...baseModels, ...POS_HR_UNIQUE_MODELS];
}
