/**
 * ARCA point-of-sale and journal behavior of l10n_ar
 * (models/account_journal.py).
 */
import { L10nArError } from './errors';

export interface AfipPosSystem {
  readonly value: string;
  readonly label: string;
}

/** _get_l10n_ar_afip_pos_types_selection (models/account_journal.py:38-48). */
export const AFIP_POS_SYSTEMS: readonly AfipPosSystem[] = [
  { value: 'II_IM', label: 'Pre-printed Invoice' },
  { value: 'RLI_RLM', label: 'Online Invoice' },
  { value: 'BFERCEL', label: 'Electronic Fiscal Bond - Online Invoice' },
  { value: 'FEERCELP', label: 'Export Voucher - Billing Plus' },
  { value: 'FEERCEL', label: 'Export Voucher - Online Invoice' },
  { value: 'CPERCEL', label: 'Product Coding - Online Voucher' },
  { value: 'CF', label: 'External Fiscal Controller' },
];

/** _compute_l10n_ar_is_pos (models/account_journal.py:29-32). */
export function isArPos(input: {
  readonly countryCode: string | null | undefined;
  readonly journalType: string;
  readonly useDocuments: boolean;
}): boolean {
  return input.countryCode === 'AR' && input.journalType === 'sale' && input.useDocuments;
}

/**
 * _compute_l10n_ar_afip_pos_system (models/account_journal.py:34-36): the
 * Python `is_pos and current` keeps the current value only on a POS journal
 * and yields False otherwise.
 */
export function afipPosSystemValue(
  isPos: boolean,
  current: string | null | undefined,
): string | false {
  return isPos ? (current ?? false) : false;
}

interface JournalLetters {
  readonly issued: Readonly<Record<string, readonly string[]>>;
  readonly received: Readonly<Record<string, readonly string[]>>;
}

/** The allowed letters per direction and company responsibility code (lines 55-94). */
const JOURNAL_LETTERS: JournalLetters = {
  issued: {
    '1': ['A', 'B', 'E', 'M'],
    '4': ['C', 'E'],
    '5': [],
    '6': ['C', 'E'],
    '7': ['B', 'C', 'I'],
    '8': ['I'],
    '9': ['I'],
    '10': [],
    '13': ['C', 'E'],
    '15': [],
    '16': [],
  },
  received: {
    '1': ['A', 'B', 'C', 'E', 'M', 'I'],
    '4': ['B', 'C', 'I'],
    '5': ['B', 'C', 'I'],
    '6': ['A', 'B', 'C', 'M', 'I'],
    '7': ['B', 'C', 'I'],
    '8': ['E', 'B', 'C'],
    '9': ['E', 'B', 'C'],
    '10': ['E', 'B', 'C'],
    '13': ['A', 'B', 'C', 'M', 'I'],
    '15': ['B', 'C', 'I'],
    '16': ['A', 'C', 'M'],
  },
};

/**
 * _get_journal_letter (models/account_journal.py:50-96).
 *
 * A POS journal issues documents and any other journal receives them. The
 * company responsibility picks the row, and an optional counterpart
 * responsibility narrows it to the intersection. Odoo builds that
 * intersection with sets (unordered); this keeps the source row's order.
 */
export function journalLetter(input: {
  readonly isPos: boolean;
  readonly companyResponsibilityCode: string | null | undefined;
  readonly counterpartResponsibilityCode?: string | null;
}): string[] {
  if (!input.companyResponsibilityCode) {
    throw new L10nArError(
      'missing_company_responsibility',
      'Can not create chart of account until you configure your company ARCA Responsibility and VAT.',
    );
  }
  const direction = input.isPos ? 'issued' : 'received';
  const letters = JOURNAL_LETTERS[direction][input.companyResponsibilityCode];
  if (!letters) {
    throw new L10nArError(
      'unknown_responsibility_code',
      `Unknown ARCA responsibility code: ${input.companyResponsibilityCode}`,
    );
  }
  if (!input.counterpartResponsibilityCode) return [...letters];
  const otherDirection = input.isPos ? 'received' : 'issued';
  const counterpart = new Set(
    JOURNAL_LETTERS[otherDirection][input.counterpartResponsibilityCode] ?? [],
  );
  return letters.filter((letter) => counterpart.has(letter));
}

const NO_POS_DOCUMENTS = [
  '23',
  '24',
  '25',
  '26',
  '27',
  '28',
  '33',
  '43',
  '45',
  '46',
  '48',
  '58',
  '60',
  '61',
  '150',
  '151',
  '157',
  '158',
  '161',
  '162',
  '164',
  '166',
  '167',
  '171',
  '172',
  '180',
  '182',
  '186',
  '188',
  '332',
];
const USUAL_CODES = ['1', '2', '3', '6', '7', '8', '11', '12', '13'];
const MIPYME_CODES = ['201', '202', '203', '206', '207', '208', '211', '212', '213'];
const INVOICE_M_CODES = ['51', '52', '53'];
const RECEIPT_M_CODES = ['54'];
const RECEIPT_CODES = ['4', '9', '15'];
const EXPO_CODES = ['19', '20', '21'];
const TIQUE_CODES = ['81', '82', '83', '110', '112', '113', '115', '116', '118', '119', '120'];
const LSG_CODES = ['331'];

export interface JournalCodesDomain {
  readonly operator: 'in' | 'not in';
  readonly codes: readonly string[];
}

/**
 * _get_codes_per_journal_type (models/account_journal.py:103-140): the
 * document types a journal may use, as the `code` domain it builds.
 */
export function journalCodes(input: {
  readonly journalType: string;
  readonly isPos: boolean;
  readonly posSystem: string | null | undefined;
}): JournalCodesDomain {
  const { journalType, isPos, posSystem } = input;
  if (
    (journalType === 'sale' && !isPos) ||
    (journalType === 'purchase' && ['II_IM', 'RLI_RLM'].includes(posSystem ?? ''))
  ) {
    return { operator: 'in', codes: [...NO_POS_DOCUMENTS, ...LSG_CODES] };
  }
  if (journalType === 'purchase' && posSystem === 'RAW_MAW') {
    return { operator: 'in', codes: ['60', '61'] };
  }
  if (journalType === 'purchase') {
    return { operator: 'not in', codes: NO_POS_DOCUMENTS };
  }
  if (posSystem === 'II_IM') {
    return {
      operator: 'in',
      codes: [
        ...USUAL_CODES,
        ...RECEIPT_CODES,
        ...EXPO_CODES,
        ...INVOICE_M_CODES,
        ...RECEIPT_M_CODES,
      ],
    };
  }
  if (posSystem === 'RAW_MAW' || posSystem === 'RLI_RLM') {
    return {
      operator: 'in',
      codes: [
        ...USUAL_CODES,
        ...RECEIPT_CODES,
        ...INVOICE_M_CODES,
        ...RECEIPT_M_CODES,
        ...MIPYME_CODES,
      ],
    };
  }
  if (posSystem === 'CPERCEL' || posSystem === 'CPEWS') {
    return { operator: 'in', codes: [...USUAL_CODES, ...INVOICE_M_CODES] };
  }
  if (posSystem === 'BFERCEL' || posSystem === 'BFEWS') {
    return { operator: 'in', codes: [...USUAL_CODES, ...MIPYME_CODES] };
  }
  if (['FEERCEL', 'FEEWS', 'FEERCELP'].includes(posSystem ?? '')) {
    return { operator: 'in', codes: EXPO_CODES };
  }
  if (posSystem === 'CF') {
    return { operator: 'in', codes: TIQUE_CODES };
  }
  return { operator: 'in', codes: [] };
}

/**
 * _check_afip_pos_system (models/account_journal.py:142-151): a purchase POS
 * journal only accepts the pre-printed, online or electronic system.
 * Returns one message per offending journal, like Odoo's joined ValidationError.
 */
export function purchasePosSystemErrors(
  journals: readonly {
    readonly id: number | string;
    readonly isPos: boolean;
    readonly journalType: string;
    readonly posSystem: string | null | undefined;
  }[],
): string[] {
  const allowed = ['II_IM', 'RLI_RLM', 'RAW_MAW'];
  return journals
    .filter(
      (journal) =>
        journal.isPos &&
        journal.journalType === 'purchase' &&
        !allowed.includes(journal.posSystem ?? ''),
    )
    .map(
      (journal) =>
        `The pos system ${journal.posSystem} can not be used on a purchase journal (id ${journal.id})`,
    );
}

/**
 * _check_afip_pos_number (models/account_journal.py:153-159): a POS journal
 * needs a number between 1 and 99999. Returns Odoo's first error message.
 */
export function posNumberError(posNumber: number, isPos: boolean): string | null {
  if (!isPos) return null;
  if (posNumber === 0) return 'Please define an ARCA POS number';
  if (posNumber > 99999) return 'Please define a valid ARCA POS number (5 digits max)';
  return null;
}

/** _onchange_set_short_name (models/account_journal.py:161-167): the 5-digit journal code. */
export function shortNameForPos(input: {
  readonly journalType: string;
  readonly posNumber: number | null | undefined;
}): string | null {
  if (input.journalType !== 'sale' || !input.posNumber) return null;
  return String(input.posNumber).padStart(5, '0');
}
