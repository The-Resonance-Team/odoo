// FatturaPA partner and payment import helpers.
//
// Source: odoo-old/addons/l10n_it_edi/models/account_move.py
//   _l10n_it_edi_search_partner     :1463-1473
//   _l10n_it_edi_get_payment_info   :1593-1610
//   _l10n_it_edi_get_partner_info   :1612-1682
//
// The XML tree is reduced to the text values each method reads, as in the
// UBL/CII port: the lxml traversal and the ORM writes are the caller's.

import { parseFatturaPaDate } from './notification';
import { isPersonalCodiceFiscale, isValidItVat } from './vat';
import { capwords, xmlFloat } from './xml-values';

/** One leaf of an Odoo domain, or a prefix operator. */
export type ItDomainItem = readonly [string, string, unknown] | '|' | '&' | '!';

/** One candidate domain of _l10n_it_edi_search_partner (:1463-1473). */
export type ItPartnerDomain = readonly ItDomainItem[];

/**
 * _l10n_it_edi_search_partner (:1463-1473): the domains tried in order:
 * VAT and destination code, VAT, codice fiscale (with and without the IT
 * prefix), then email or PEC. Empty entries are dropped, and the company
 * domain is appended by the caller.
 */
export function partnerSearchDomains(input: {
  readonly vat?: string | false | null;
  readonly codiceFiscale?: string | false | null;
  readonly email?: string | false | null;
  readonly destinationCode?: string | false | null;
}): ItPartnerDomain[] {
  const hasVatPartner = Boolean(input.vat) && !['/', 'na', 'NA'].includes(input.vat as string);
  const domains: ItPartnerDomain[] = [];
  if (hasVatPartner && input.destinationCode) {
    domains.push([
      ['vat', 'ilike', input.vat],
      ['l10n_it_pa_index', 'ilike', input.destinationCode],
    ]);
  }
  if (hasVatPartner) {
    domains.push([['vat', 'ilike', input.vat]]);
  }
  if (input.codiceFiscale) {
    domains.push([
      ['l10n_it_codice_fiscale', 'in', ['IT' + input.codiceFiscale, input.codiceFiscale]],
    ]);
  }
  if (input.email) {
    domains.push(['|', ['email', '=', input.email], ['l10n_it_pec_email', '=', input.email]]);
  }
  return domains;
}

/** One DettaglioPagamento node reduced to its text values. */
export interface ItPaymentNode {
  readonly accountNumber?: string | null;
  readonly paymentMode?: string | null;
  readonly invoiceDateDue?: string | null;
  readonly amount?: string | null;
  readonly paymentCode?: string | null;
}

export interface ItPaymentInfo {
  readonly accountNumber: string | false;
  readonly paymentMode: string | false;
  readonly invoiceDateDue: Date | false;
  readonly amount: number;
  readonly paymentCode: string | false;
}

/** _l10n_it_edi_get_payment_info (:1593-1610): the payment nodes and their total. */
export function paymentInfo(nodes: readonly ItPaymentNode[]): {
  readonly info: ItPaymentInfo[];
  readonly amountTotal: number;
} {
  const info: ItPaymentInfo[] = [];
  let amountTotal = 0.0;
  for (const node of nodes) {
    const amount = xmlFloat(node.amount);
    info.push({
      accountNumber: (node.accountNumber || '').trim() || false,
      paymentMode: (node.paymentMode || '').trim() || false,
      invoiceDateDue: parseFatturaPaDate(node.invoiceDateDue) || false,
      amount,
      paymentCode: (node.paymentCode || '').trim() || false,
    });
    amountTotal += amount;
  }
  return { info, amountTotal };
}

/** One CedentePrestatore / CessionarioCommittente node reduced to its text values. */
export interface ItPartnerInfoNode {
  readonly anagrafica?: {
    readonly denominazione?: string | null;
    readonly nome?: string | null;
    readonly cognome?: string | null;
  } | null;
  /** Direct children, read when the node has no Anagrafica (simplified invoices). */
  readonly denominazione?: string | null;
  readonly nome?: string | null;
  readonly cognome?: string | null;
  readonly codiceFiscale?: string | null;
  readonly idFiscaleIva?: {
    readonly idPaese?: string | null;
    readonly idCodice?: string | null;
  } | null;
  readonly sede?: {
    readonly nazione?: string | null;
    readonly indirizzo?: string | null;
    readonly numeroCivico?: string | null;
    readonly comune?: string | null;
    readonly cap?: string | null;
  } | null;
  readonly telefono?: string | null;
  readonly email?: string | null;
}

export interface ItPartnerInfo {
  readonly postalAddress: {
    readonly countryCode: string;
    readonly street?: string | false;
    readonly city?: string | false;
    readonly zip?: string | false;
  };
  readonly vat: string;
  readonly codiceFiscale: string | false;
  readonly isCompany: boolean;
  readonly name: string;
  readonly phone: string | false;
  readonly email: string | false;
}

/**
 * _l10n_it_edi_get_partner_info (:1612-1682): name, VAT and country (the
 * VAT prefix first, the address country second), the Italian codice fiscale
 * reused as VAT when it is a valid company number, and the capitalized
 * address.
 */
export function partnerInfo(node: ItPartnerInfoNode): ItPartnerInfo {
  const master = node.anagrafica || null;
  const companyName = (master ? master.denominazione : node.denominazione) || '';
  const firstName = (master ? master.nome : node.nome) || '';
  const lastName = (master ? master.cognome : node.cognome) || '';
  const name = companyName || `${lastName} ${firstName}`;

  const codiceFiscale = (node.codiceFiscale || '').trim() || false;
  let vatNoPrefix = (node.idFiscaleIva?.idCodice || '').trim() || false;
  let isCompany = true;
  let countryCode: string;
  if (vatNoPrefix) {
    countryCode = (node.idFiscaleIva?.idPaese || '').trim().toUpperCase();
  } else {
    countryCode = (node.sede?.nazione || '').trim().toUpperCase();
    // An Italian codice fiscale may be the VAT number if it is not personal.
    if (countryCode === 'IT' && codiceFiscale) {
      if (isPersonalCodiceFiscale(codiceFiscale)) {
        isCompany = false;
      } else if (isValidItVat(codiceFiscale)) {
        vatNoPrefix = codiceFiscale;
      }
    }
  }

  const postalAddress: {
    countryCode: string;
    street?: string | false;
    city?: string | false;
    zip?: string | false;
  } = {
    countryCode,
  };
  if (node.sede) {
    const fullAddress = `${node.sede.indirizzo || ''} ${node.sede.numeroCivico || ''}`.trim();
    postalAddress.street = capwords(fullAddress) || false;
    postalAddress.city = capwords(node.sede.comune || '') || false;
    postalAddress.zip = (node.sede.cap || '').trim() || false;
  }

  return {
    postalAddress,
    vat: vatNoPrefix ? `${countryCode}${vatNoPrefix}` : '/',
    codiceFiscale,
    isCompany,
    name,
    phone: (node.telefono || '').trim() || false,
    email: (node.email || '').trim() || false,
  };
}
