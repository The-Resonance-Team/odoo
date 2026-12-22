/**
 * SII invoice configuration checks.
 *
 * Port of `_l10n_es_sii_check_move_configuration`
 * (l10n_es_edi_sii/models/account_move.py:342-411). It returns the error
 * messages Odoo stores on the document instead of raising.
 */
import { isForeignPartner } from './partner';
import { flattenTaxes } from './taxes';

import type { SiiCompany, SiiInvoiceLine, SiiPartner } from './types';

export interface SiiConfigurationInput {
  readonly company: SiiCompany;
  readonly isPurchaseDocument: boolean;
  /** Odoo's `is_outbound`: `in_invoice`, `out_refund` or `in_receipt`. */
  readonly isOutbound: boolean;
  readonly ref?: string | null;
  readonly lines: readonly SiiInvoiceLine[];
  readonly commercialPartner: SiiPartner;
}

/** Renders Odoo's `False` tax type for the message, where Python would raise on join. */
const typeLabel = (type: string | null): string => (type === null ? 'False' : type);

/**
 * Returns the blocking configuration errors of one invoice, in Odoo's order
 * (company VAT, certificate, tax agency, vendor reference, then per line).
 */
export function checkMoveConfiguration(input: SiiConfigurationInput): string[] {
  const { company } = input;
  const errors: string[] = [];

  if (!(company.hasVat ?? Boolean(company.vat))) {
    errors.push(`VAT number is missing on company ${company.name}.`);
  }
  if (!company.hasSiiCertificate) errors.push('Please configure the certificate for SII.');
  if (!company.taxAgency) errors.push('Please specify a tax agency on your company for SII.');
  if (input.isPurchaseDocument && !input.ref) {
    errors.push('You must set a Vendor Reference for this vendor bill.');
  }

  const lines = input.lines.filter(
    (line) => !['line_section', 'line_subsection', 'line_note'].includes(line.displayType ?? ''),
  );

  for (const line of lines) {
    const taxes = flattenTaxes(line.taxes);
    const counts = new Map<string | null, number>();
    for (const tax of taxes) {
      const type = tax.l10nEsType ?? null;
      counts.set(type, (counts.get(type) ?? 0) + 1);
    }
    const duplicateTypes = [...counts].filter(([, count]) => count > 1).map(([type]) => type);
    if (duplicateTypes.length > 0) {
      const lineName = line.displayName ?? String(line.id);
      errors.push(
        `Line ${lineName} has duplicate tax types: ${duplicateTypes.map(typeLabel).join(', ')}`,
      );
    }

    const mainTaxCount =
      (counts.get('sujeto') ?? 0) +
      (counts.get('no_sujeto') ?? 0) +
      (counts.get('no_sujeto_loc') ?? 0);
    if (mainTaxCount > 1) {
      errors.push(
        `Line ${line.displayName ?? String(line.id)} should only have one main tax type.`,
      );
    }
  }

  const allTaxes = lines.flatMap((line) => flattenTaxes(line.taxes));
  const isForeign = isForeignPartner(input.commercialPartner);
  if (
    input.isOutbound &&
    isForeign &&
    allTaxes.length > 0 &&
    !allTaxes.some((tax) => tax.taxScope)
  ) {
    errors.push(
      'In case of a foreign customer, you need to configure the tax scope on taxes. ' +
        `Please configure tax scope on taxes: ${allTaxes.map((tax) => tax.name ?? '').join(', ')}`,
    );
  }

  return errors;
}
