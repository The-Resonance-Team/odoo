// Pure port of the res.city display-name formatting.
// Source: odoo-old/addons/base_address_extended/models/res_city.py
// _compute_display_name :18-26.
// Plain values only: no ORM, recordsets, translations or database.

export interface CityDisplayNameInput {
  readonly name: string;
  readonly zipcode?: string | null;
  /** `city.state_id.name`, already resolved. */
  readonly stateName?: string | null;
  /** `context.get('formatted_display_name')` (res_city.py:23). */
  readonly formattedDisplayName?: boolean;
}

// _compute_display_name (res_city.py:20-26): "name (zip)", and with the
// formatted context and a state, the vertical-tab state suffix.
export function computeCityDisplayName(input: CityDisplayNameInput): string {
  const name = input.zipcode ? `${input.name} (${input.zipcode})` : input.name;
  if (input.formattedDisplayName && input.stateName) {
    return `${name} \v--${input.stateName}--`;
  }
  return name;
}
