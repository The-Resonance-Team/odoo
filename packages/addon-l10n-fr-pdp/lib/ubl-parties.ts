// Pure UBL party, price and narration node values of Odoo 20 l10n_fr_pdp.
// Source: odoo-old/addons/l10n_fr_pdp/models/account_edi_xml_ubl_21_fr.py:187-267
//         odoo-old/addons/l10n_fr_pdp/models/account_edi_ubl.py:6-20

import { FloatFmt } from '@odoo/addon-account-edi-ubl-cii';

import type { UblNode } from './ubl-fr';
import { ALLOWED_CODES, ALLOWED_CODES_PATTERN } from './ubl-fr';

/** _ubl_add_party_identification_nodes' identifier branch (account_edi_xml_ubl_21_fr.py:187-197). */
export function getPartyIdentificationNodes(identifier: {
  readonly scheme?: string | null;
  readonly value?: string | null;
}): UblNode[] | null {
  if (!identifier.scheme || !identifier.value) {
    return null;
  }
  return [{ 'cbc:ID': { _text: identifier.value, schemeID: identifier.scheme } }];
}

/** _ubl_add_party_legal_entity_nodes (account_edi_xml_ubl_21_fr.py:209-222). */
export function getPartyLegalEntityNode(input: {
  readonly registrationName: string;
  readonly siren: string | null | undefined;
}): UblNode {
  return {
    'cac:PartyLegalEntity': {
      'cbc:RegistrationName': { _text: input.registrationName },
      'cbc:CompanyID': { _text: input.siren ?? '', schemeID: '0002' },
    },
  };
}

/**
 * _ubl_add_accounting_supplier_party_tax_scheme_nodes (account_edi_xml_ubl_21_fr.py:223-237):
 * a partner without VAT (or with '/') falls back to TAX with its SIRET.
 */
export function getAccountingSupplierTaxSchemeNode(input: {
  readonly vat: string | null | undefined;
  readonly siret: string | null | undefined;
}): UblNode | null {
  if ((!input.vat || input.vat === '/') && input.siret) {
    return {
      'cac:PartyTaxScheme': [
        {
          'cbc:CompanyID': { _text: input.siret },
          'cac:TaxScheme': { 'cbc:ID': { _text: 'TAX' } },
        },
      ],
    };
  }
  return null;
}

/** _pdp_add_invoice_tax_representative_party_nodes (account_edi_xml_ubl_21_fr.py:139-153). */
export function getTaxRepresentativePartyNode(input: {
  readonly taxUnitName: string;
  readonly taxUnitVat: string;
  readonly addressNode: UblNode;
}): UblNode {
  const addressNode = { ...input.addressNode };
  const country = addressNode['cac:Country'];
  if (country && typeof country === 'object') {
    addressNode['cac:Country'] = { ...(country as UblNode), 'cbc:Name': null };
  }
  return {
    'cac:TaxRepresentativeParty': {
      'cac:PartyName': { 'cbc:Name': { _text: input.taxUnitName } },
      'cac:PostalAddress': addressNode,
      'cac:PartyTaxScheme': {
        'cbc:CompanyID': { _text: input.taxUnitVat },
        'cac:TaxScheme': { 'cbc:ID': { _text: 'VAT' } },
      },
    },
  };
}

/** _ubl_add_line_price_node (account_edi_xml_ubl_21_fr.py:238-267). */
export function getLinePriceNode(input: {
  readonly priceAmount: number;
  readonly currencyName: string;
}): UblNode {
  const price = new FloatFmt(input.priceAmount, 1, 6).toString();
  return {
    'cac:Price': {
      'cbc:PriceAmount': { _text: price, currencyID: input.currencyName },
      'cac:AllowanceCharge': {
        'cbc:ChargeIndicator': [{ _text: 'false' }],
        'cbc:Amount': [{ _text: new FloatFmt(0, 1, 6).toString(), currencyID: input.currencyName }],
        'cbc:BaseAmount': { _text: price, currencyID: input.currencyName },
      },
    },
  };
}

/** markupsafe.escape, which Odoo's html_escape aliases (odoo/tools/misc.py:1274). */
export function htmlEscape(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll("'", '&#39;')
    .replaceAll('"', '&#34;');
}

/**
 * _import_ubl_invoice_add_narration (account_edi_ubl.py:13-20): for a PDP
 * company, every note has its #CODE# markers removed and becomes an escaped
 * paragraph.
 */
export function getImportNarration(notes: readonly string[]): string {
  return notes
    .map((note) => '<p>' + htmlEscape(note.replace(ALLOWED_CODES_PATTERN, '').trim()) + '</p>')
    .join('');
}

/** The mandatory note codes a UBL note list may carry (used to validate markers). */
export function isAllowedNoteCode(code: string): boolean {
  return ALLOWED_CODES.includes(code);
}
