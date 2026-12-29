// IoT Box code-upgrade schedule decisions.
// Source: odoo-old/addons/iot_drivers/tools/upgrade.py (pinned 67611077d3ee):
// - get_last_stable_odoo_version :21-27
// - get_update_day :30-46

const UPDATE_DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'] as const;

export type UpdateDay = (typeof UPDATE_DAYS)[number];

export function getLastStableOdooVersion(): string {
  return 'saas-19.4';
}

export function getUpdateDay(serialNumber: string): UpdateDay {
  let sum = 0;
  for (let i = 0; i < serialNumber.length; i += 1) {
    sum += serialNumber.charCodeAt(i);
  }
  return UPDATE_DAYS[sum % 5] as UpdateDay;
}

export function listUpdateDays(): readonly UpdateDay[] {
  return UPDATE_DAYS;
}
