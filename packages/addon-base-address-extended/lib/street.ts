// Pure port of the Odoo 20 street split/join helpers.
// Sources: odoo-old/odoo/tools/business_data.py (street_split :101-116 and the
// _ADDRESS_REGEXES at :6-30) and
// odoo-old/addons/base_address_extended/models/res_partner.py
// (_inverse_street_data :24-30, _compute_street_data :32-37).
// Plain strings only: no ORM, recordsets or database.

export interface StreetParts {
  /** Odoo `street_name`. */
  readonly streetName: string;
  /** Odoo `street_number`: the building number. */
  readonly streetNumber: string;
  /** Odoo `street_number2`: the door number. */
  readonly streetNumber2: string;
}

export interface StreetFields {
  readonly streetName?: string | null;
  readonly streetNumber?: string | null;
  readonly streetNumber2?: string | null;
}

// _ADDRESS_REGEXES[0] (business_data.py:8-14): the building number leads.
// Python's DOTALL is the `s` flag; `u` keeps `.` on code points like Python.
const BUILDING_FIRST =
  /^([0-9][a-zA-Z0-9/-]*)[,\s]+(.*?)(?:\s*[-,/]\s*((?=.*\p{Nd})(?:(?!\s*,\s*|\s+-\s+).)+))?$/su;

// _ADDRESS_REGEXES[1] (business_data.py:16-29): the street leads, then the
// building and door numbers. Python's `(?(comma)|...)` conditional is emulated
// by two ordered alternatives: the comma branch first, then the no-comma branch
// with the lookahead Python only applies without a comma. Duplicating the
// building/door groups keeps Python's backtracking order: at each street
// length the comma branch is tried before the no-comma one.
// Groups: 1 street, 3/4 comma-branch building/door, 6/7 no-comma building/door.
const STREET_FIRST =
  /^(.*?)\s*(?:,(\s*)([0-9][a-zA-Z0-9/-]*)?(?:\s*[-,/]\s*((?=.*\p{Nd})(?:(?!\s*,\s*|\s+-\s+).)+))?|(\s*)([0-9][a-zA-Z0-9/-]*)?(?=\s+[,-/]|\s*$)(?:\s*[-,/]\s*((?=.*\p{Nd})(?:(?!\s*,\s*|\s+-\s+).)+))?)/su;

interface RawAddressMatch {
  readonly street?: string;
  readonly buildingNumber?: string;
  readonly doorNumber?: string;
}

function matchAddress(street: string): RawAddressMatch | null {
  const leading = BUILDING_FIRST.exec(street);
  if (leading) {
    return { street: leading[2], buildingNumber: leading[1], doorNumber: leading[3] };
  }
  const trailing = STREET_FIRST.exec(street);
  if (!trailing) {
    return null;
  }
  return {
    street: trailing[1],
    buildingNumber: trailing[3] ?? trailing[6],
    doorNumber: trailing[4] ?? trailing[7],
  };
}

// street_split (business_data.py:101-116).
export function splitStreet(street: string | null | undefined): StreetParts {
  const match = matchAddress(street ?? '');
  if (!match) {
    return { streetName: '', streetNumber: '', streetNumber2: '' };
  }
  return {
    streetName: (match.street ?? '').trim(),
    streetNumber: (match.buildingNumber ?? '').trim(),
    streetNumber2: (match.doorNumber ?? '').trim(),
  };
}

// _inverse_street_data (res_partner.py:24-30): "name number" then " - door".
export function joinStreet(parts: StreetFields): string {
  let street = ((parts.streetName ?? '') + ' ' + (parts.streetNumber ?? '')).trim();
  if (parts.streetNumber2) {
    street = street + ' - ' + parts.streetNumber2;
  }
  return street;
}
