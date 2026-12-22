// Pure CIUS-RO invoice constraints of Odoo 20.
// Source: odoo-old/addons/l10n_ro_edi/models/account_edi_xml_ubl_ciusro.py
//   SECTOR_RO_CODES               :6
//   _export_invoice_constraints   :193-235
// and odoo-old/addons/account_edi_ubl_cii/models/account_edi_common.py
//   _check_required_fields        :414-448
//
// The constraints are returned as Odoo's key -> English message map. The
// translations and the constraint-error aggregation are the caller's.

import { checkRequiredFields } from '@odoo/addon-account-edi-ubl-cii';

import { SECTOR_RO_CODES } from './constants';
import { additionalIdentifier, formatSectorRo, hasVat, type CiusroPartnerRef } from './vat';

/** Partner values the constraints read; displayName is Odoo's display_name. */
export interface CiusroConstraintPartner extends CiusroPartnerRef {
  readonly displayName: string;
  readonly city?: string | null;
  readonly street?: string | null;
  readonly stateCode?: string | null;
}

export interface CiusroConstraintsInput {
  readonly supplier: CiusroConstraintPartner;
  readonly customer: CiusroConstraintPartner;
}

const FIELD_LABELS = { city: 'City', street: 'Street', state_id: 'State' } as const;

function requiredFieldMessage(field: keyof typeof FIELD_LABELS, displayName: string): string {
  return `The field '${FIELD_LABELS[field]}' is required on ${displayName}.`;
}

/**
 * _export_invoice_constraints (account_edi_xml_ubl_ciusro.py:193-235): the
 * supplier needs a VAT or RO_EN, both parties need city/street/state, and a
 * Bucharest city must be SECTOR1-6. The UBL 2.0 base constraints are passed in
 * and merged, as the Odoo override starts from them.
 */
export function getCiusroInvoiceConstraints(
  input: CiusroConstraintsInput,
  baseConstraints: Readonly<Record<string, string>> = {},
): Record<string, string> {
  const constraints: Record<string, string> = { ...baseConstraints };
  const { supplier } = input;

  if (!hasVat(supplier.vat) && !additionalIdentifier(supplier, 'RO_EN')) {
    constraints.ciusro_supplier_tax_identifier_required = `The following partner doesn't have a VAT nor any other Peppol-routable identifier: ${supplier.displayName}. At least one of them is required. `;
  }

  for (const partnerType of ['supplier', 'customer'] as const) {
    const partner = input[partnerType];
    const values = {
      city: partner.city,
      street: partner.street,
      state_id: partner.stateCode,
    };
    for (const field of ['city', 'street', 'state_id'] as const) {
      const check = checkRequiredFields({ [field]: values[field] }, field);
      if (!check.ok) {
        constraints[`ciusro_${partnerType}_${field}_required`] = requiredFieldMessage(
          field,
          partner.displayName,
        );
      }
    }

    if (
      partner.countryCode === 'RO' &&
      partner.stateCode === 'B' &&
      partner.city &&
      !(SECTOR_RO_CODES as readonly string[]).includes(formatSectorRo(partner.city))
    ) {
      constraints[`ciusro_${partnerType}_invalid_city_name`] =
        `The following partner's city name is invalid: ${partner.displayName}. If partner's state is București, the city name must be 'SECTORX', where X is a number between 1-6.`;
    }
  }

  return constraints;
}
