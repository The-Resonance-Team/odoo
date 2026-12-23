/**
 * Pre-send validation of a delivery note, from Odoo 20
 * `l10n_gr_edi_delivery_note/models/stock_picking.py:318-391`.
 */
import { streetSplit, type PreErrorEntry } from '@odoo/addon-l10n-gr-edi';

/** The picking, company, partner and move values the checks read. */
export interface PickingPreErrorInput {
  state: string;
  company: {
    hasAadeId: boolean;
    hasAadeKey: boolean;
    name: string;
    street: string | null;
    zip: string | null;
    city: string | null;
    vat: string | null;
  };
  partner: {
    name: string;
    street: string | null;
    zip: string | null;
    city: string | null;
    vat: string | null;
  } | null;
  moves: readonly { measurementUnit: string | null }[];
}

/**
 * All errors caught before sending a delivery note to myDATA.
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/stock_picking.py:318-391`
 * (`_l10n_gr_edi_get_pre_error_dict`): returns an actionable error dictionary
 * keyed like Odoo's, in the same insertion order. Odoo attaches
 * `action_text` and an action dict built from `_get_records_action` (company
 * or partner) or a fixed settings URL; this port records only the `target` of
 * that action. Odoo's `_()` translations are not ported: the English source
 * strings are returned. Note that the missing-ZIP message of the company says
 * "partner", exactly like Odoo.
 */
export function pickingPreErrorDict(input: PickingPreErrorInput): Record<string, PreErrorEntry> {
  const errors: Record<string, PreErrorEntry> = {};
  const company = input.company;
  const partner = input.partner;

  if (input.state !== 'done') {
    errors['l10n_gr_edi_picking_not_done'] = {
      message: 'myDATA: You can only send to myDATA from a done delivery order.',
    };
  }
  if (!company.hasAadeId || !company.hasAadeKey) {
    errors['l10n_gr_edi_company_no_cred'] = {
      message: 'myDATA: You need to set AADE ID and Key in the company settings.',
      target: 'gr_settings',
    };
  }
  if (!company.zip || !company.city) {
    errors['l10n_gr_edi_company_no_zip_city'] = {
      message: `myDATA: Missing city and/or ZIP code on partner ${company.name}.`,
      target: 'company',
    };
  }
  const issuerStreet = streetSplit(company.street);
  if (!issuerStreet.streetName || !issuerStreet.streetNumber) {
    errors['l10n_gr_edi_company_no_street'] = {
      message: `myDATA: Missing street and/or street number on company ${company.name}.`,
      target: 'company',
    };
  }
  if (!company.vat) {
    errors['l10n_gr_edi_company_no_vat'] = {
      message: `myDATA: Missing VAT on company ${company.name}.`,
      target: 'company',
    };
  }
  if (!partner) {
    errors['l10n_gr_edi_no_partner'] = {
      message: 'myDATA: Partner must be filled to be able to send to myDATA.',
    };
  }
  if (partner) {
    if (!partner.vat) {
      errors['l10n_gr_edi_partner_no_vat'] = {
        message: `myDATA: Missing VAT on partner ${partner.name}.`,
        target: 'partner',
      };
    }
    if (!partner.zip || !partner.city) {
      errors['l10n_gr_edi_partner_no_zip_city'] = {
        message: `myDATA: Missing city and/or ZIP code on partner ${partner.name}.`,
        target: 'partner',
      };
    }
    const counterpartStreet = streetSplit(partner.street);
    if (!counterpartStreet.streetName || !counterpartStreet.streetNumber) {
      errors['l10n_gr_edi_partner_no_street'] = {
        message: `myDATA: Missing street and/or street number on partner ${partner.name}.`,
        target: 'partner',
      };
    }
  }

  input.moves.forEach((move, index) => {
    if (!move.measurementUnit) {
      const lineNo = index + 1;
      errors[`l10n_gr_edi_${lineNo}_missing_uom`] = {
        message: `myDATA: unit of measure on line ${lineNo} is invalid, please select between 'Units', 'kg', 'L', 'm', 'm²' or 'm³'`,
      };
    }
  });
  return errors;
}

/**
 * Alerts displayed on a picking: its pre-send errors, or none.
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/stock_picking.py:120-127`
 * (`_compute_l10n_gr_edi_alerts`): errors are only computed for a Greek
 * company's done picking, and Odoo reads them from the saved record
 * (`_origin`), so the caller passes the pre-errors of that record. Any other
 * case sets False (`null` here).
 */
export function pickingAlerts(input: {
  isGreekCompany: boolean;
  state: string;
  preErrors: Record<string, PreErrorEntry>;
}): Record<string, PreErrorEntry> | null {
  if (input.isGreekCompany && input.state === 'done') {
    return input.preErrors;
  }
  return null;
}
