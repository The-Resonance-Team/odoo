/**
 * Pure pre-send validation from Odoo 20
 * `l10n_gr_edi/models/account_move.py`.
 */
import {
  COMBINATIONS_WITH_POSSIBLE_EMPTY_TYPE,
  TYPES_WITH_FORBIDDEN_CLASSIFICATION,
  TYPES_WITH_MANDATORY_COUNTERPART,
  TYPES_WITH_VAT_CATEGORY_8,
  VALID_TAX_AMOUNTS,
} from './classification-data';

/** Where Odoo's error action points; Odoo embeds the action dict itself. */
export type PreErrorTarget = 'company' | 'partner' | 'gr_settings';

/** One entry of the actionable error dictionary. */
export interface PreErrorEntry {
  message: string;
  target?: PreErrorTarget;
}

/** The move, company and line values the pre-send checks read. */
export interface PreErrorInput {
  state: string;
  company: {
    hasAadeId: boolean;
    hasAadeKey: boolean;
    countryCode: string | null | undefined;
    city: string | null | undefined;
    zip: string | null | undefined;
    vat: string | null | undefined;
    name: string;
  };
  invType: string | null | undefined;
  partner: {
    vat?: string | null;
    countryCode?: string | null;
    zip?: string | null;
    city?: string | null;
    name?: string;
  } | null;
  isPurchase: boolean;
  lines: readonly {
    lineNo: number;
    displayType?: string | null;
    clsCategory?: string | null;
    availableClsCategory?: string | null;
    clsType?: string | null;
    availableClsType?: string | null;
    /** Amounts of the flattened taxes hierarchy. */
    taxAmounts: readonly number[];
    taxExemptionCategory?: string | null;
  }[];
}

/** Lines that carry no accounting content (Odoo display types). */
const SKIPPED_DISPLAY_TYPES = ['line_section', 'line_subsection', 'line_note'];

/**
 * All errors caught before sending a move to myDATA.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move.py:533-631`
 * (`_l10n_gr_edi_get_pre_error_dict`): returns an actionable error dictionary
 * keyed like Odoo's. Odoo attaches `action_text` and an action dict from
 * `_get_records_action` (company or partner) or a fixed settings URL; this
 * port instead records the `target` of that action. Odoo's `_()`
 * translations are not ported: the English source strings are returned.
 */
export function preErrorDict(input: PreErrorInput): Record<string, PreErrorEntry> {
  const errors: Record<string, PreErrorEntry> = {};
  const company = input.company;
  const partner = input.partner;

  if (input.state !== 'posted') {
    errors['l10n_gr_edi_move_not_posted'] = {
      message: 'You can only send to myDATA from a posted invoice.',
    };
  }
  if (!company.hasAadeId || !company.hasAadeKey) {
    errors['l10n_gr_edi_company_no_cred'] = {
      message: 'You need to set AADE ID and Key in the company settings.',
      target: 'gr_settings',
    };
  }
  if (company.countryCode !== 'GR' && (!company.city || !company.zip)) {
    errors['l10n_gr_edi_company_no_zip_street'] = {
      message: `Missing city and/or ZIP code on company ${company.name}.`,
      target: 'company',
    };
  }
  if (!company.vat) {
    errors['l10n_gr_edi_company_no_vat'] = {
      message: `Missing VAT on company ${company.name}.`,
      target: 'company',
    };
  }
  if (!input.invType) {
    errors['l10n_gr_edi_no_inv_type'] = { message: 'Missing myDATA Invoice Type.' };
  }
  if (!partner) {
    errors['l10n_gr_edi_no_partner'] = {
      message: 'Partner must be filled to be able to send to myDATA.',
    };
  }
  if (partner) {
    if (!partner.vat) {
      errors['l10n_gr_edi_partner_no_vat'] = {
        message: `Missing VAT on partner ${partner.name}.`,
        target: 'partner',
      };
    }
    if (
      (partner.countryCode !== 'GR' ||
        (TYPES_WITH_MANDATORY_COUNTERPART as readonly string[]).includes(input.invType ?? '')) &&
      (!partner.zip || !partner.city)
    ) {
      errors['l10n_gr_edi_partner_no_zip_street'] = {
        message: `Missing city and/or ZIP code on partner ${partner.name}.`,
        target: 'partner',
      };
    }
  }

  const moveDisallowClassification =
    input.isPurchase &&
    (TYPES_WITH_FORBIDDEN_CLASSIFICATION as readonly string[]).includes(input.invType ?? '');

  for (const line of input.lines) {
    if (line.displayType && SKIPPED_DISPLAY_TYPES.includes(line.displayType)) {
      continue;
    }
    const lineNo = line.lineNo;
    if (moveDisallowClassification && line.clsCategory) {
      errors[`l10n_gr_edi_${lineNo}_forbidden_classification`] = {
        message: `myDATA classification is not allowed on line ${lineNo}.`,
      };
    }
    if (!line.clsCategory && line.availableClsCategory && !moveDisallowClassification) {
      errors[`l10n_gr_edi_line_${lineNo}_missing_cls_category`] = {
        message: `Missing myDATA classification category on line ${lineNo}.`,
      };
    }
    const combinationAllowedEmpty = COMBINATIONS_WITH_POSSIBLE_EMPTY_TYPE.some(
      ([type, category]) => type === input.invType && category === line.clsCategory,
    );
    if (!line.clsType && line.availableClsType && !combinationAllowedEmpty) {
      errors[`l10n_gr_edi_line_${lineNo}_missing_cls_type`] = {
        message: `Missing myDATA classification type on line ${lineNo}.`,
      };
    }
    const taxes = line.taxAmounts;
    if (taxes.length > 1) {
      errors[`l10n_gr_edi_line_${lineNo}_multi_tax`] = {
        message: `myDATA does not support multiple taxes on line ${lineNo}.`,
      };
    }
    if (
      taxes.length === 0 &&
      !(TYPES_WITH_VAT_CATEGORY_8 as readonly string[]).includes(input.invType ?? '')
    ) {
      errors[`l10n_gr_edi_line_${lineNo}_missing_tax`] = {
        message: `Missing tax on line ${lineNo}.`,
      };
    }
    if (taxes.length === 1 && taxes[0] === 0 && !line.taxExemptionCategory) {
      errors[`l10n_gr_edi_line_${lineNo}_missing_tax_exempt`] = {
        message: `Missing myDATA Tax Exemption Category for line ${lineNo}.`,
      };
    }
    if (taxes.length === 1 && !VALID_TAX_AMOUNTS.includes(taxes[0])) {
      errors[`l10n_gr_edi_line_${lineNo}_invalid_tax_amount`] = {
        message:
          `Invalid tax amount for line ${lineNo}. The valid values are ` +
          `${VALID_TAX_AMOUNTS.join(', ')}.`,
      };
    }
  }
  return errors;
}
