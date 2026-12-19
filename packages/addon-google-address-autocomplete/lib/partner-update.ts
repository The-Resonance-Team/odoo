// The partner form update planned after a place is selected.
// Source: odoo-old/addons/google_address_autocomplete/static/src/address_autocomplete/google_address_autocomplete.js
// standardAddressFields :9-38, selectAddressProposition :89-130, extractProps :154-166.

import type { RecordRef, StandardAddress } from './translate';

/**
 * The address fields the widget knows, in Odoo's object order (:9-38). The
 * order drives both the update loop and the order of the joined leftovers.
 */
export const STANDARD_ADDRESS_FIELDS = [
  'street',
  'street2',
  'city',
  'state_id',
  'zip',
  'country_id',
  'city_id',
] as const;

export type StandardAddressField = (typeof STANDARD_ADDRESS_FIELDS)[number];

/** Address detail used instead of the field name itself (:96-100). */
export const ADDRESS_FIELD_TO_DETAIL: Readonly<Record<string, string>> = {
  street: 'formatted_street_number',
  country_id: 'country',
  state_id: 'state',
};

/** Field metadata read by the widget (:103-105). */
export interface AddressFieldInfo {
  readonly type?: string;
}

export interface AddressUpdateInput {
  /** The details response, translated to the standard address shape. */
  readonly address: StandardAddress;
  /** The `addressFieldMap` option (field name -> record field name). */
  readonly addressFieldMap?: Readonly<Record<string, string>>;
  /** `record.activeFields`: field names present in the current view. */
  readonly activeFields: Readonly<Record<string, unknown>>;
  /** `record.fields`: field name -> metadata. */
  readonly fields: Readonly<Record<string, AddressFieldInfo>>;
  /** `this.props.name`: the field the widget is mounted on. */
  readonly fieldName: string;
}

/**
 * Port of selectAddressProposition's value assembly (:107-128).
 *
 * Each known address field is written when its record field is active
 * (many2one pairs become {id, display_name}, other pairs keep the name, and
 * falsy values become false). Values whose record field does not exist are
 * collected in order and joined into the widget's own field, unless that
 * field was already written.
 */
export function planAddressFieldUpdate(input: AddressUpdateInput): Record<string, unknown> {
  const addressFieldMap = input.addressFieldMap ?? {};
  const valuesToUpdate: Record<string, unknown> = {};
  const rest: string[] = [];

  for (const fieldName of STANDARD_ADDRESS_FIELDS) {
    const addressField = ADDRESS_FIELD_TO_DETAIL[fieldName] || fieldName;
    let value: unknown = input.address[addressField];

    const recordFieldName = addressFieldMap[fieldName] || fieldName;
    if (Object.hasOwn(input.activeFields, recordFieldName)) {
      if (input.fields[recordFieldName]?.type === 'many2one') {
        const ref = value as RecordRef | null | undefined;
        value = ref && { id: ref[0], display_name: ref[1] };
      } else if (Array.isArray(value)) {
        value = value[1];
      }
      valuesToUpdate[recordFieldName] = value || false;
    } else if (!Object.hasOwn(input.fields, recordFieldName) && value) {
      value = Array.isArray(value) ? value[1] : value;
      rest.push(String(value));
    }
  }
  if (!Object.hasOwn(valuesToUpdate, input.fieldName) && rest.length) {
    valuesToUpdate[input.fieldName] = rest.join(' ');
  }
  return valuesToUpdate;
}

/**
 * Port of extractProps' option collection (:154-166): only the options named
 * after a standard address field, and only when truthy, become the map.
 */
export function extractAddressFieldMap(
  options: Readonly<Record<string, unknown>> = {},
): Record<string, string> {
  const addressFieldMap: Record<string, string> = {};
  for (const fieldName of STANDARD_ADDRESS_FIELDS) {
    const optionValue = options[fieldName];
    if (optionValue) {
      addressFieldMap[fieldName] = String(optionValue);
    }
  }
  return addressFieldMap;
}
