// Pure port of Odoo 20 partner address formatting.
// Source: odoo-old/odoo/addons/base/models/res_partner.py:1302-1341 and the
// city-line field reordering of _view_get_address (:187-196).

// _get_default_address_format (res_partner.py:1302-1304).
const DEFAULT_ADDRESS_FORMAT =
  '%(street)s\n%(street2)s\n%(city)s %(state_code)s %(zip)s\n%(country_name)s';

// ADDRESS_FIELDS plus the computed state fields (res_partner.py:35, :157-164).
const ADDRESS_FORMAT_FIELDS = [
  'street',
  'street2',
  'zip',
  'city',
  'state_id',
  'country_id',
  'state_code',
  'state_name',
] as const;

export interface AddressParts {
  readonly street?: string | null;
  readonly street2?: string | null;
  readonly zip?: string | null;
  readonly city?: string | null;
  readonly stateCode?: string | null;
  readonly stateName?: string | null;
  readonly countryCode?: string | null;
  readonly countryName?: string | null;
  // commercial_company_name (res_partner.py:399, :1319).
  readonly parentName?: string | null;
  readonly hasParent?: boolean;
  // res.country.address_format, null when the partner has no country.
  readonly countryAddressFormat?: string | null;
}

export interface DisplayAddressOptions {
  // without_name in _display_address (res_partner.py:1328).
  readonly withoutName?: boolean;
  readonly separator?: string;
}

// _get_address_format (res_partner.py:1306-1307): the country format when the
// partner has a country, the default template otherwise.
export function getAddressFormat(countryAddressFormat?: string | null): string {
  return countryAddressFormat || DEFAULT_ADDRESS_FORMAT;
}

// Python's dict-based % formatting; a missing key is '' through the
// defaultdict(str) of _prepare_display_address (res_partner.py:1311-1321).
function formatAddressTemplate(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/%\(([^)]+)\)s/g, (_match, key: string) => values[key] ?? '');
}

// _display_address (res_partner.py:1328-1341) with _prepare_display_address
// (:1309-1326). The caller supplies the country name, state codes and the
// commercial company name already resolved; no ORM lookup or translation runs.
export function displayAddress(parts: AddressParts, options: DisplayAddressOptions = {}): string {
  const separator = options.separator ?? '\n';
  let addressFormat = getAddressFormat(parts.countryAddressFormat);
  const values: Record<string, string> = {
    state_code: parts.stateCode ?? '',
    state_name: parts.stateName ?? '',
    country_code: parts.countryCode ?? '',
    country_name: parts.countryName ?? '',
    parent_name: parts.parentName ?? '',
    street: parts.street ?? '',
    street2: parts.street2 ?? '',
    zip: parts.zip ?? '',
    city: parts.city ?? '',
  };
  if (options.withoutName) {
    values.parent_name = '';
  } else if (parts.hasParent) {
    addressFormat = '%(parent_name)s\n' + addressFormat;
  }
  const address = formatAddressTemplate(addressFormat, values).replace(/ {2,}/g, ' ');
  return address
    .split(/\r\n|\n|\r/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join(separator);
}

function extractFieldsFromAddress(addressLine: string): string[] {
  const fields = ADDRESS_FORMAT_FIELDS.filter((field) => addressLine.includes('%(' + field + ')s'));
  return fields.sort((left, right) => {
    return addressLine.indexOf('%(' + left + ')s') - addressLine.indexOf('%(' + right + ')s');
  });
}

function normalizeStateField(field: string): string {
  return field === 'state_code' || field === 'state_name' ? 'state_id' : field;
}

// Odoo's addnext move: current is placed right after previous when both nodes
// exist in the address form. Returns the node the next move starts from, which
// is null once a field is absent from the form.
function moveAfter(fields: string[], field: string, after: string | null): string | null {
  const current = fields.includes(field) ? field : null;
  if (after !== null && current !== null && fields.includes(after)) {
    fields.splice(fields.indexOf(current), 1);
    fields.splice(fields.indexOf(after) + 1, 0, current);
  }
  return current;
}

// City-line field reordering of _view_get_address (res_partner.py:187-196):
// the zip, city and state fields are ordered as the country address format
// writes them, then the remaining ones are appended. Odoo iterates a Python set
// for those leftovers, so their order is arbitrary; this port keeps the form's
// current order for determinism. Fields outside the zip/city/state trio keep
// their positions.
export function reorderAddressFields(fields: readonly string[], addressFormat: string): string[] {
  const cityLine = addressFormat
    .split('\n')
    .filter((line) => line.includes('city'))
    .map(extractFieldsFromAddress);
  if (cityLine.length === 0) {
    return [...fields];
  }
  const order = cityLine[0].map(normalizeStateField);
  const result = [...fields];
  const concerned = new Set(['zip', 'city', 'state_id']);
  let current: string | null = order.length > 0 && result.includes(order[0]) ? order[0] : null;
  if (current !== null) {
    concerned.delete(current);
  }
  for (const field of order.slice(1)) {
    current = moveAfter(result, field, current);
    concerned.delete(field);
  }
  for (const field of fields) {
    if (!concerned.has(field)) continue;
    current = moveAfter(result, field, current);
    concerned.delete(field);
  }
  return result;
}
