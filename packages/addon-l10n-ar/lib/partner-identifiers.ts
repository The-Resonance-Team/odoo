/**
 * Argentina's additional partner identifiers (l10n_ar
 * tools/partner_identifiers.py).
 *
 * The metadata is Odoo's: labels and help texts are the English msgids
 * (translations are not ported), `category` is the generic partner category
 * and `countries` restricts where an identifier is offered. `validation`
 * names the python-stdnum check that Odoo attaches as `validation_function`;
 * see ./cuit.
 */
import { validateCuit, validateDni, type ArIdentifierResult } from './cuit';

export interface ArIdentifierMetadata {
  readonly label: string;
  readonly help: string;
  readonly category: 'CN';
  readonly countries: readonly string[];
  readonly sequence?: number;
  readonly placeholder?: string;
  readonly validation?: 'cuit' | 'dni';
}

/**
 * tools/partner_identifiers.py:55-138, keyed by identifier. `AR_CI` is
 * registered without an AFIP code: its document type depends on the
 * partner's province (models/res_partner.py:49-63).
 */
export const AR_ADDITIONAL_IDENTIFIERS_METADATA: Readonly<Record<string, ArIdentifierMetadata>> = {
  AR_AN: {
    label: 'AN',
    help: 'Birth certificate / Acta de nacimiento.',
    category: 'CN',
    countries: ['AR'],
  },
  AR_CDI: {
    label: 'CDI',
    help: 'Identification Code.',
    category: 'CN',
    countries: ['AR'],
  },
  AR_CDM: {
    label: 'CdM',
    help: 'Migration Certificate / Certificado de migración.',
    category: 'CN',
    countries: ['AR'],
  },
  AR_CI: {
    label: 'CI',
    help: "Provincial ID card (Cédula de Identidad); the AFIP document type is derived from the partner's province.",
    category: 'CN',
    countries: ['AR'],
  },
  AR_CIBAR: {
    label: 'CIBAR',
    help: 'CI Bs. As. RNP.',
    category: 'CN',
    countries: ['AR'],
  },
  AR_CPF: {
    label: 'CPF',
    help: 'CI Federal Police.',
    category: 'CN',
    countries: ['AR'],
  },
  AR_CUIL: {
    sequence: 30,
    label: 'CUIL',
    help: 'Unique Labor Identification Code (Código Único de Identificación Laboral).',
    category: 'CN',
    validation: 'cuit',
    countries: ['AR'],
  },
  AR_DNI: {
    sequence: 20,
    label: 'DNI',
    help: 'National Identity Card (Documento Nacional de Identidad).',
    placeholder: '34586675',
    category: 'CN',
    validation: 'dni',
    countries: ['AR'],
  },
  AR_ET: {
    label: 'ET',
    help: 'Pending (en trámite).',
    category: 'CN',
    countries: ['AR'],
  },
  AR_LC: {
    label: 'LC',
    help: 'Libreta cívica.',
    category: 'CN',
    countries: ['AR'],
  },
  AR_LE: {
    label: 'LE',
    help: 'Libreta de enrolamiento.',
    category: 'CN',
    countries: ['AR'],
  },
  AR_SIGD: {
    sequence: 110,
    label: 'SIGD',
    help: 'Unidentified / global daily sales (Sin identificar / venta global diaria).',
    category: 'CN',
    countries: ['AR'],
  },
  AR_UPAPP: {
    label: 'UpApP',
    help: 'Used by Anses for Padrón.',
    category: 'CN',
    countries: ['AR'],
  },
};

/** The validation a local identifier has, or null when it has none. */
export function arIdentifierValidation(key: string, value: string): ArIdentifierResult | null {
  const validation = AR_ADDITIONAL_IDENTIFIERS_METADATA[key]?.validation;
  if (validation === 'cuit') return validateCuit(value);
  if (validation === 'dni') return validateDni(value);
  return null;
}

/** odoo.tools.partner_identifiers.is_identifier_void: placeholders meaning "no value". */
export function isIdentifierVoid(identifier: string | null | undefined): boolean {
  if (!identifier) return true;
  return ['/', 'na', 'NA', 'N/A', 'not applicable'].includes(identifier);
}

export interface ArPreferredIdentifier {
  readonly key: string;
  readonly value: string;
  readonly category?: string;
  readonly countries?: readonly string[];
  readonly sequence?: number;
  readonly label?: string;
  readonly help?: string;
}

/** res.partner._get_legal_entity_category_priority (base res_partner.py:1778-1779). */
const LEGAL_ENTITY_CATEGORY_PRIORITY: Readonly<Record<string, number>> = {
  EN: 0,
  VAT: 1,
  TIN: 1,
  GST: 1,
  CN: 2,
};

/**
 * The AR part of res.partner._get_preferred_legal_entity_identifier_vals
 * (base res_partner.py:1806-1821): keep legal-entity categories, then take
 * the lowest sequence and, on a tie, the best category. `identifiers` is the
 * partner's combined identifier map (VAT under its TIN key plus the
 * additional identifiers), and `metadata` must describe every key that can
 * win. Insertion order breaks full ties, like the Python dict.
 */
export function pickPreferredArIdentifier(
  identifiers: Readonly<Record<string, string>>,
  metadata: Readonly<Record<string, ArIdentifierMetadata>> = AR_ADDITIONAL_IDENTIFIERS_METADATA,
): ArPreferredIdentifier | null {
  const candidates: ArPreferredIdentifier[] = [];
  for (const [key, value] of Object.entries(identifiers)) {
    const meta = metadata[key] ?? {};
    const category = meta.category;
    if (!(category && category in LEGAL_ENTITY_CATEGORY_PRIORITY) && key !== 'TIN') continue;
    candidates.push({ key, value, ...meta });
  }
  const rank = (candidate: ArPreferredIdentifier): [number, number] => [
    candidate.sequence ?? 100,
    LEGAL_ENTITY_CATEGORY_PRIORITY[candidate.category ?? ''] ?? 100,
  ];
  candidates.sort((a, b) => {
    const [aSequence, aCategory] = rank(a);
    const [bSequence, bCategory] = rank(b);
    return aSequence - bSequence || aCategory - bCategory;
  });
  return candidates[0] ?? null;
}
