// FatturaPA document type (TipoDocumento TDxx) selection.
//
// Source: odoo-old/addons/l10n_it_edi/models/account_move.py
//   _l10n_it_edi_document_type_mapping        :1122-1204
//   _l10n_it_edi_get_document_type           :1206-1241
//   _l10n_it_edi_is_simplified_document_type :1243-1246
// The features themselves are built by _l10n_it_edi_features_for_document_type_selection
// (:1103-1120); this module takes them as plain values so it stays DB-free.

/** One TDxx document type. */
export type ItDocumentTypeCode =
  | 'TD01'
  | 'TD02'
  | 'TD03'
  | 'TD04'
  | 'TD05'
  | 'TD06'
  | 'TD07'
  | 'TD08'
  | 'TD09'
  | 'TD16'
  | 'TD17'
  | 'TD18'
  | 'TD19'
  | 'TD28';

/** A value compared against one requirement of a document type. */
export type ItDocumentTypeValue =
  | string
  | boolean
  | ReadonlySet<string>
  | readonly string[]
  | false
  | undefined;

/** The features of an invoice, as the selection compares them. */
export interface ItDocumentTypeFeatures {
  readonly moveTypes?: string;
  readonly partnerInEu?: boolean;
  readonly partnerCountryCode?: string | false;
  readonly simplified?: boolean;
  readonly selfInvoice?: boolean;
  readonly taxTags?: ReadonlySet<string>;
  readonly downpayment?: boolean;
  readonly servicesOrGoods?: string | false;
  readonly goodsInItaly?: boolean;
  readonly professionalFees?: boolean;
  readonly debitNote?: boolean;
}

/** The requirements of one document type; `importType` is used on import. */
export interface ItDocumentTypeRequirement extends Omit<ItDocumentTypeFeatures, 'moveTypes'> {
  readonly moveTypes?: string | readonly string[];
  readonly importType?: 'in_invoice' | 'in_refund';
}

export type ItDocumentTypeMapping = Readonly<Record<ItDocumentTypeCode, ItDocumentTypeRequirement>>;

/**
 * _l10n_it_edi_document_type_mapping (:1122-1204): the required features for
 * every TDxx code, in Odoo's declaration order (that order is the selection
 * priority). Feature names are the camelCase of Odoo's dict keys.
 */
export const DOCUMENT_TYPE_MAPPING: ItDocumentTypeMapping = {
  TD01: {
    moveTypes: ['in_invoice', 'out_invoice'],
    importType: 'in_invoice',
    selfInvoice: false,
    simplified: false,
    downpayment: false,
    professionalFees: false,
    debitNote: false,
  },
  TD02: {
    moveTypes: ['out_invoice'],
    importType: 'in_invoice',
    selfInvoice: false,
    simplified: false,
    downpayment: true,
    professionalFees: false,
  },
  TD03: {
    moveTypes: ['out_invoice'],
    importType: 'in_invoice',
    selfInvoice: false,
    simplified: false,
    downpayment: true,
    professionalFees: true,
  },
  TD04: {
    moveTypes: ['out_refund'],
    importType: 'in_refund',
    selfInvoice: false,
    simplified: false,
  },
  TD05: {
    moveTypes: ['in_invoice', 'out_invoice'],
    importType: 'in_invoice',
    selfInvoice: false,
    simplified: false,
    debitNote: true,
  },
  TD06: {
    moveTypes: ['out_invoice'],
    importType: 'in_invoice',
    selfInvoice: false,
    simplified: false,
    downpayment: false,
    professionalFees: true,
  },
  TD07: {
    moveTypes: ['out_invoice'],
    importType: 'in_invoice',
    selfInvoice: false,
    simplified: true,
    debitNote: false,
  },
  TD08: {
    moveTypes: ['out_refund'],
    importType: 'in_refund',
    selfInvoice: false,
    simplified: true,
  },
  TD09: {
    moveTypes: ['out_invoice'],
    importType: 'in_invoice',
    selfInvoice: false,
    simplified: true,
    debitNote: true,
  },
  TD28: {
    moveTypes: ['in_invoice', 'in_refund'],
    importType: 'in_invoice',
    simplified: false,
    selfInvoice: true,
    partnerCountryCode: 'SM',
  },
  TD16: {
    moveTypes: ['in_invoice', 'in_refund'],
    importType: 'in_invoice',
    simplified: false,
    selfInvoice: true,
    taxTags: new Set(['VJ6', 'VJ7', 'VJ8', 'VJ12', 'VJ13', 'VJ14', 'VJ15', 'VJ16', 'VJ17']),
  },
  TD17: {
    moveTypes: ['in_invoice', 'in_refund'],
    importType: 'in_invoice',
    simplified: false,
    selfInvoice: true,
    servicesOrGoods: 'service',
    taxTags: new Set(['VJ3']),
  },
  TD18: {
    moveTypes: ['in_invoice', 'in_refund'],
    importType: 'in_invoice',
    simplified: false,
    selfInvoice: true,
    servicesOrGoods: 'consu',
    goodsInItaly: false,
    partnerInEu: true,
    taxTags: new Set(['VJ9']),
  },
  TD19: {
    moveTypes: ['in_invoice', 'in_refund'],
    importType: 'in_invoice',
    simplified: false,
    selfInvoice: true,
    servicesOrGoods: 'consu',
    goodsInItaly: true,
    taxTags: new Set(['VJ3']),
  },
};

/**
 * The `compare` closure of _l10n_it_edi_get_document_type (:1214-1222): a
 * list requirement matches by membership, a set requirement by intersection,
 * anything else by equality.
 */
export function compareDocumentTypeValue(
  actual: ItDocumentTypeValue,
  expected: ItDocumentTypeValue,
): boolean {
  if (Array.isArray(expected) || expected instanceof Set) {
    if (actual instanceof Set) {
      const expectedSet =
        expected instanceof Set ? expected : new Set(expected as readonly string[]);
      return [...actual].some((value) => expectedSet.has(value));
    }
    return (expected as readonly string[]).includes(actual as string);
  }
  return actual === expected;
}

/**
 * The mapping loop of _l10n_it_edi_get_document_type (:1224-1240): the first
 * TDxx whose every declared requirement matches. Requirements absent from the
 * invoice features are not compared.
 */
export function selectDocumentType(
  features: ItDocumentTypeFeatures,
  mapping: ItDocumentTypeMapping = DOCUMENT_TYPE_MAPPING,
): ItDocumentTypeCode | false {
  for (const code of Object.keys(mapping) as ItDocumentTypeCode[]) {
    const requirements = mapping[code];
    const matches = Object.entries(features).every(([key, actual]) => {
      if (!(key in requirements)) return true;
      return compareDocumentTypeValue(actual, requirements[key as keyof ItDocumentTypeRequirement]);
    });
    if (matches) return code;
  }
  return false;
}

const SIMPLIFIED_CODES: Readonly<Record<string, ItDocumentTypeCode>> = {
  TD01: 'TD07',
  TD04: 'TD08',
  TD05: 'TD09',
};

/**
 * _l10n_it_edi_get_document_type (:1206-1241): a user-selected type wins,
 * except that an ordinary type switches to its simplified sibling when the
 * invoice qualifies as simplified; otherwise the features select one.
 */
export function getDocumentType(input: {
  readonly selectedCode?: string | false | null;
  readonly isSimplified: boolean;
  readonly features: ItDocumentTypeFeatures;
  readonly mapping?: ItDocumentTypeMapping;
}): string | false {
  if (input.selectedCode) {
    const simplified = SIMPLIFIED_CODES[input.selectedCode];
    if (simplified && input.isSimplified) return simplified;
    return input.selectedCode;
  }
  return selectDocumentType(input.features, input.mapping);
}

/** _l10n_it_edi_is_simplified_document_type (:1243-1246). */
export function isSimplifiedDocumentType(
  documentType: string | false | null | undefined,
  mapping: ItDocumentTypeMapping = DOCUMENT_TYPE_MAPPING,
): boolean {
  if (!documentType) return false;
  return mapping[documentType as ItDocumentTypeCode]?.simplified ?? false;
}

/** The `import_type` of a document type, used to pick the imported move type. */
export function importTypeForDocumentType(
  documentType: string,
  mapping: ItDocumentTypeMapping = DOCUMENT_TYPE_MAPPING,
): 'in_invoice' | 'in_refund' | undefined {
  return mapping[documentType as ItDocumentTypeCode]?.importType;
}
