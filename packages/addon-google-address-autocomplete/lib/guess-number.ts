// House-number guessing when Google returns no street_number component.
// Source: odoo-old/addons/google_address_autocomplete/controllers/google_address_autocomplete.py
// _guess_number_from_input :83-95.

import { removeEvery } from './text';

export interface AddressPartsForGuess {
  readonly zip?: string;
  readonly street?: string;
  readonly city?: string;
}

/**
 * Port of _guess_number_from_input (:83-95).
 *
 * Removes the zip, street and city from the typed input to isolate the house
 * number, keeps what precedes the first comma and trims it. Python str.replace
 * removes every occurrence, hence removeEvery; the order zip, street, city is
 * Odoo's (:90-93).
 */
export function guessNumberFromInput(
  sourceInput: string,
  standardAddress: AddressPartsForGuess,
): string {
  const withoutKnownParts = removeEvery(
    removeEvery(removeEvery(sourceInput, standardAddress.zip ?? ''), standardAddress.street ?? ''),
    standardAddress.city ?? '',
  );
  return withoutKnownParts.split(',')[0].trim();
}
