/**
 * Picking values and onchange decisions from Odoo 20
 * `l10n_gr_edi_delivery_note/models/stock_picking.py:12-180` and
 * `models/stock_move.py:33-50`.
 */
import { streetSplit } from '@odoo/addon-l10n-gr-edi';

import { isGreekCompany } from './company';

/**
 * Move-purpose codes of the `l10n_gr_edi_move_purpose` selection
 * (stock_picking.py:43-69). The labels are UI text and are not ported; the
 * codes matter because `'19'` keeps the free-text purpose and `'5'` marks a
 * return.
 */
export const MOVE_PURPOSE_CODES = [
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  '11',
  '12',
  '13',
  '14',
  '15',
  '16',
  '17',
  '18',
  '19',
] as const;

/**
 * Default move purpose of a new picking.
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/stock_picking.py:12-13`
 * (`_default_l10n_gr_edi_move_purpose`): `'1'` (sale) for a Greek company,
 * None otherwise.
 */
export function defaultMovePurpose(countryCode: string | null | undefined): string | null {
  return isGreekCompany(countryCode) ? '1' : null;
}

/**
 * Keep the free-text move purpose only for "other movements".
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/stock_picking.py:129-133`
 * (`_onchange_l10n_gr_edi_other_move_purpose`): when the purpose is not
 * `'19'` and a free text exists, it is cleared (False); otherwise it is left
 * untouched. The cleared value is `null` here.
 */
export function otherMovePurposeOnchange(
  movePurpose: string | null | undefined,
  otherMovePurpose: string | null | undefined,
): string | null {
  if (movePurpose !== '19' && otherMovePurpose) {
    return null;
  }
  return otherMovePurpose ?? null;
}

/** The four address fields an onchange writes (loading or delivery). */
export interface PickingAddressFields {
  street: string | null;
  number: string | null;
  zip: string | null;
  city: string | null;
}

/** Values the two address onchanges read. */
export interface PickingAddressOnchangeInput {
  state: string;
  countryCode: string | null | undefined;
  street: string | null | undefined;
  zip: string | null | undefined;
  city: string | null | undefined;
}

/**
 * One address onchange, shared by the loading and delivery variants.
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/stock_picking.py:135-167`: a done
 * picking is skipped, leaving the fields untouched (returned as `null` here);
 * a Greek company splits the street and falls back to `''` for a missing ZIP
 * or city; any other company clears all four fields (False, `null` here).
 */
function addressOnchange(input: PickingAddressOnchangeInput): PickingAddressFields | null {
  if (input.state === 'done') {
    return null;
  }
  if (!isGreekCompany(input.countryCode)) {
    return { street: null, number: null, zip: null, city: null };
  }
  const street = streetSplit(input.street);
  return {
    street: street.streetName,
    number: street.streetNumber,
    zip: input.zip || '',
    city: input.city || '',
  };
}

/**
 * Loading-address onchange (`_onchange_l10n_gr_edi_loading_address`).
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/stock_picking.py:135-150`. The
 * fields are the `l10n_gr_edi_loading_address_*` ones.
 */
export function loadingAddressOnchange(
  input: PickingAddressOnchangeInput,
): PickingAddressFields | null {
  return addressOnchange(input);
}

/**
 * Delivery-address onchange (`_onchange_l10n_gr_edi_delivery_address`).
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/stock_picking.py:152-167`. The
 * fields are the `l10n_gr_edi_delivery_address_*` ones.
 */
export function deliveryAddressOnchange(
  input: PickingAddressOnchangeInput,
): PickingAddressFields | null {
  return addressOnchange(input);
}

/**
 * Clear the vehicle number outside a Greek company.
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/stock_picking.py:169-173`
 * (`_onchange_l10n_gr_edi_vehicle_number`): a non-Greek company with a value
 * clears it (False, `null` here); everything else is left untouched.
 */
export function vehicleNumberOnchange(
  isGreek: boolean,
  vehicleNumber: string | null | undefined,
): string | null {
  if (!isGreek && vehicleNumber) {
    return null;
  }
  return vehicleNumber ?? null;
}

/**
 * Move purpose of a return picking.
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/stock_picking.py:175-180`
 * (`_prepare_return_picking_default_values`): a Greek company forces purpose
 * `'5'` (return) into the default values; otherwise the base values are kept.
 */
export function returnPickingValues<T extends Record<string, unknown>>(
  base: T,
  countryCode: string | null | undefined,
): T & { l10n_gr_edi_move_purpose?: string } {
  if (!isGreekCompany(countryCode)) {
    return base;
  }
  return { ...base, l10n_gr_edi_move_purpose: '5' };
}

/** Address values `_get_new_picking_values` adds for a Greek company. */
export interface NewPickingAddressValues {
  l10n_gr_edi_loading_address_street: string;
  l10n_gr_edi_loading_address_number: string;
  l10n_gr_edi_loading_address_zip: string | null;
  l10n_gr_edi_loading_address_city: string | null;
  l10n_gr_edi_delivery_address_street: string;
  l10n_gr_edi_delivery_address_number: string;
  l10n_gr_edi_delivery_address_zip: string | null;
  l10n_gr_edi_delivery_address_city: string | null;
}

/**
 * Address values of a picking created from a stock move.
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/stock_move.py:33-50`
 * (`_get_new_picking_values`): for a non-Greek company the base values are
 * returned unchanged; for a Greek one the company street is split into the
 * loading address and the move partner street into the delivery address, and
 * both ZIP and city are copied. Odoo's False for a missing ZIP or city is
 * `null` here.
 */
export function newPickingValues<T extends Record<string, unknown>>(
  base: T,
  input: {
    countryCode: string | null | undefined;
    company: { street: string | null; zip: string | null; city: string | null };
    partner: { street: string | null; zip: string | null; city: string | null };
  },
): T & Partial<NewPickingAddressValues> {
  if (!isGreekCompany(input.countryCode)) {
    return base;
  }
  const loading = streetSplit(input.company.street);
  const delivery = streetSplit(input.partner.street);
  return {
    ...base,
    l10n_gr_edi_loading_address_street: loading.streetName,
    l10n_gr_edi_loading_address_number: loading.streetNumber,
    l10n_gr_edi_loading_address_zip: input.company.zip,
    l10n_gr_edi_loading_address_city: input.company.city,
    l10n_gr_edi_delivery_address_street: delivery.streetName,
    l10n_gr_edi_delivery_address_number: delivery.streetNumber,
    l10n_gr_edi_delivery_address_zip: input.partner.zip,
    l10n_gr_edi_delivery_address_city: input.partner.city,
  };
}
