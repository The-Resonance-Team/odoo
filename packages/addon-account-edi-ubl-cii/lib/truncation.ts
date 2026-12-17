// Pure ports of the EN16931 length caps of Odoo 20.
// Source: odoo-old/addons/account_edi_ubl_cii/models/account_edi_ubl_cen_en16931.py
//   _ubl_add_notes_nodes                     :15-22
//   _ubl_get_partner_address_node           :23-38
//   _ubl_add_line_item_name_description_nodes :40-48
//   _ubl_truncate_allowance_charge_reason    :61-69
//
// [BR-FR-MAP-17/18/19] cap notes and reasons to 1024 characters, address
// lines and item names to 255, and the postal code to 10.

export interface AddressTexts {
  readonly street?: string | null;
  readonly street2?: string | null;
  readonly city?: string | null;
  readonly stateName?: string | null;
  readonly zip?: string | null;
}

export interface TruncatedAddressTexts {
  readonly street?: string | null;
  readonly street2?: string | null;
  readonly city?: string | null;
  readonly stateName?: string | null;
  readonly zip?: string | null;
}

/** Python slicing `value[:length]` counts code points, not UTF-16 units. */
function truncate(value: string | null | undefined, length: number): string | null | undefined {
  if (typeof value !== 'string') {
    return value;
  }
  const chars = [...value];
  return chars.length > length ? chars.slice(0, length).join('') : value;
}

/** _ubl_add_notes_nodes (account_edi_ubl_cen_en16931.py:15-22). */
export function truncateEn16931Notes(notes: readonly string[]): string[] {
  return notes.map((note) => truncate(note, 1024) as string);
}

/** _ubl_get_partner_address_node (account_edi_ubl_cen_en16931.py:23-38). */
export function truncateEn16931Address(address: AddressTexts): TruncatedAddressTexts {
  return {
    street: truncate(address.street, 255),
    street2: truncate(address.street2, 255),
    city: truncate(address.city, 255),
    stateName: truncate(address.stateName, 255),
    zip: truncate(address.zip, 10),
  };
}

/** _ubl_add_line_item_name_description_nodes (account_edi_ubl_cen_en16931.py:40-48). */
export function truncateEn16931ItemName(
  name: string | null | undefined,
): string | null | undefined {
  return truncate(name, 255);
}

/** _ubl_truncate_allowance_charge_reason (account_edi_ubl_cen_en16931.py:61-69). */
export function truncateEn16931AllowanceChargeReason(
  reason: string | null | undefined,
): string | null | undefined {
  return truncate(reason, 1024);
}
