// Structured payment references, ported from addons/account/tools/structured_reference.py.
//
// Source: odoo-old/addons/account/tools/structured_reference.py (Odoo 20 @
// 67611077d3ee). account_qr_code_sepa calls is_valid_structured_reference and
// sanitize_structured_reference; addon-account does not expose them yet, so
// this package carries the pure port. No ORM, database or translation.

/** `sanitize_structured_reference` (:8-18): strip whitespace, and unwrap a Belgian +++/*** reference. */
export function sanitizeStructuredReference(reference: string): string {
  const ref = reference.replace(/\s/g, '');
  if (/^(\+{3}|\*{3}|)\d{3}\/\d{4}\/\d{5}\1$/.test(ref)) {
    return ref.replace(/[+*/]/g, '');
  }
  return ref;
}

// python-stdnum luhn.is_valid: the standard mod-10 check.
function luhnIsValid(digits: string): boolean {
  let sum = 0;
  let double = false;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    let digit = Number(digits[index]);
    if (double) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

// The mod 97-10 check shared by ISO 11649: letters count as 10..35 and the
// whole number must be 1 modulo 97.
function mod97Remainder(value: string): number {
  let letters = '';
  for (const char of value) {
    const code = char.charCodeAt(0);
    if (char >= 'A' && char <= 'Z') {
      letters += String(code - 55);
    } else {
      letters += char;
    }
  }
  let remainder = 0;
  for (const digit of letters) {
    remainder = (remainder * 10 + Number(digit)) % 97;
  }
  return remainder;
}

/** `is_valid_structured_reference_iso` (:32-38), via stdnum.iso11649. */
export function isValidStructuredReferenceIso(reference: string): boolean {
  const ref = sanitizeStructuredReference(reference).toUpperCase();
  if (!/^RF\d{2}[A-Z0-9]+$/.test(ref)) {
    return false;
  }
  return mod97Remainder(ref.slice(4) + ref.slice(0, 4)) === 1;
}

/** `is_valid_structured_reference_be` (:40-47): mod 97 of the first 10 digits equals the last 2. */
export function isValidStructuredReferenceBe(reference: string): boolean {
  const ref = sanitizeStructuredReference(reference);
  const match = /^(\d{10})(\d{2})$/.exec(ref);
  if (!match) {
    return false;
  }
  return Number(match[1]) % 97 === Number(match[2]) % 97;
}

/** `is_valid_structured_reference_dk` (:50-62): 71</75< format, Luhn on the payment reference. */
export function isValidStructuredReferenceDk(reference: string): boolean {
  const ref = sanitizeStructuredReference(reference);
  const match = /^\+?(?:71<(\d{15})|75<(\d{16}))\+\d{8}<$/.exec(ref);
  if (!match) {
    return false;
  }
  return luhnIsValid(match[1] ?? match[2]);
}

/** `is_valid_structured_reference_fi` (:64-75): 7-3-1 weighted sum and its check digit. */
export function isValidStructuredReferenceFi(reference: string): boolean {
  const ref = sanitizeStructuredReference(reference);
  const match = /^(\d{1,19})(\d)$/.exec(ref);
  if (!match) {
    return false;
  }
  const weights = [7, 3, 1];
  let total = 0;
  const digits = [...match[1]].reverse();
  for (const [index, digit] of digits.entries()) {
    total += weights[index % 3] * Number(digit);
  }
  const checkDigit = (10 - (total % 10)) % 10;
  return checkDigit === Number(match[2]);
}

/** `is_valid_structured_reference_no_se` (:77-84): digits only, Luhn. */
export function isValidStructuredReferenceNoSe(reference: string): boolean {
  const ref = sanitizeStructuredReference(reference);
  return /^\d+$/.test(ref) && luhnIsValid(ref);
}

/** `is_valid_structured_reference_nl` (:87-124): the Dutch betalingskenmerk. */
export function isValidStructuredReferenceNl(reference: string): boolean {
  const ref = sanitizeStructuredReference(reference);
  if (/^\d{7}$/.test(ref)) {
    return true;
  }
  if (!/^\d{9,16}$/.test(ref) || ref.length === 15) {
    return false;
  }
  const check = ref[0];
  const weights = [2, 4, 8, 5, 10, 9, 7, 3, 6, 1];
  const toCheck = [...ref.slice(1).padStart(16, '0')].reverse();
  let total = 0;
  for (const [index, digit] of toCheck.entries()) {
    total += Number(digit) * weights[index % weights.length];
  }
  let computed = 11 - (total % 11);
  if (computed === 11) {
    computed = 0;
  } else if (computed === 10) {
    computed = 1;
  }
  return computed === Number(check);
}

/** `is_valid_structured_reference_si` (:126-168): the SI01 model with a mod 11 check digit. */
export function isValidStructuredReferenceSi(reference: string): boolean {
  let ref = sanitizeStructuredReference(reference);
  if (!ref.startsWith('SI01')) {
    return false;
  }
  ref = ref.slice(4);
  if ((ref.match(/-/g) ?? []).length > 2) {
    return false;
  }
  if (!/^(\d+)-(\d+)-(\d+)$/.test(ref)) {
    return false;
  }
  const core = ref.replaceAll('-', '');
  if (!/^\d+$/.test(core) || core.length < 2) {
    return false;
  }
  const digits = core.slice(0, -1);
  const givenCheckDigit = core.at(-1) as string;
  const weights = Array.from({ length: 12 }, (_, index) => index + 2).slice(0, digits.length);
  let weightedSum = 0;
  [...digits].reverse().forEach((digit, index) => {
    weightedSum += Number(digit) * (weights[index] ?? 0);
  });
  let expected = 11 - (weightedSum % 11);
  if (expected === 10 || expected === 11) {
    expected = 0;
  }
  return givenCheckDigit === String(expected);
}

/**
 * `is_valid_structured_reference` (:170-186): the SEPA-enabled country
 * validators in Odoo's order, ISO 11649 last. An empty reference is invalid.
 */
export function isValidStructuredReference(reference: string | null | undefined): boolean {
  const ref = sanitizeStructuredReference(reference ?? '');
  if (!ref) {
    return false;
  }
  return (
    isValidStructuredReferenceBe(ref) ||
    isValidStructuredReferenceDk(ref) ||
    isValidStructuredReferenceFi(ref) ||
    isValidStructuredReferenceNoSe(ref) ||
    isValidStructuredReferenceSi(ref) ||
    isValidStructuredReferenceNl(ref) ||
    isValidStructuredReferenceIso(ref)
  );
}
