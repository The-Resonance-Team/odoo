// Bizkaia LROE values: the request header and the payload values.
// Source: odoo-old/addons/l10n_es_edi_tbai/models/l10n_es_edi_tbai_document.py:262-317,
// odoo-old/addons/l10n_es_edi_tbai/models/account_move.py:320-337,
// odoo-old/addons/l10n_es_edi_tbai/data/template_LROE_bizkaia.xml:4-121.

import { getKey, type TbaiAgency } from './agencies';
import { invoiceRegimeCode } from './regime';
import { splitVat } from './vat';

/** The `eus-bizkaia-n3-data` JSON header (l10n_es_edi_tbai_document.py:283-300). */
export interface TbaiLroeDataHeader {
  readonly con: 'LROE';
  readonly apa: '2.1' | '1.1' | '2';
  readonly inte: { readonly nif: string; readonly nrs: string };
  readonly drs: { readonly mode: '140' | '240'; readonly ejer: string };
}

/**
 * The `eus-bizkaia-n3-data` value of `_prepare_post_params_bi`
 * (l10n_es_edi_tbai_document.py:283-300): version 2.1 for a freelancer's
 * purchase, 1.1 for a sale and 2 otherwise; model 140 for a freelancer, 240
 * otherwise; the fiscal year is the document year.
 */
export function lroeDataHeader(input: {
  companyVat: string | null;
  companyName: string;
  isSale: boolean;
  freelancer: boolean;
  fiscalYear: number;
}): TbaiLroeDataHeader {
  return {
    con: 'LROE',
    apa: input.freelancer && !input.isSale ? '2.1' : input.isSale ? '1.1' : '2',
    inte: { nif: splitVat(input.companyVat, 'ES')[1], nrs: input.companyName },
    drs: { mode: input.freelancer ? '140' : '240', ejer: String(input.fiscalYear) },
  };
}

/** The URL of `_prepare_post_params_bi` (l10n_es_edi_tbai_document.py:281). */
export function lroePostUrl(input: {
  agency: TbaiAgency;
  isTestEnv: boolean;
  isCancel: boolean;
}): string {
  return getKey(input.agency, input.isCancel ? 'cancel_url_' : 'post_url_', input.isTestEnv);
}

/** The LROE `Operacion` value (template_LROE_bizkaia.xml:29,105). */
export function lroeOperation(input: {
  isEmission: boolean;
  batuzCorrection?: boolean;
  isPurchase?: boolean;
}): 'A00' | 'AN0' | 'M00' {
  if (input.isPurchase) {
    if (input.batuzCorrection) return 'M00';
    return input.isEmission ? 'A00' : 'AN0';
  }
  return input.isEmission ? 'A00' : 'AN0';
}

/** The `_generate_final_xml_bi` LROE values (l10n_es_edi_tbai_document.py:302-317). */
export interface TbaiLroeXmlValues {
  readonly isEmission: boolean;
  readonly senderVat: string;
  readonly fiscalYear: string;
  readonly freelancer: boolean;
  readonly epigrafe: string | null;
  readonly tbaiB64List: readonly string[];
}

export function lroeXmlValues(input: {
  companyVat: string | null;
  fiscalYear: number;
  isCancel: boolean;
  freelancer: boolean;
  epigrafe: string | null;
  tbaiB64List: readonly string[];
}): TbaiLroeXmlValues {
  return {
    isEmission: !input.isCancel,
    senderVat: splitVat(input.companyVat, 'ES')[1],
    fiscalYear: String(input.fiscalYear),
    freelancer: input.freelancer,
    epigrafe: input.epigrafe,
    tbaiB64List: input.tbaiB64List,
  };
}

/** The vendor-bill values of `_l10n_es_tbai_get_vendor_bill_values_batuz` (account_move.py:320-337). */
export interface TbaiPurchaseValues {
  readonly ref: string | null;
  readonly isRefund: boolean;
  readonly invoiceDate: Date | null;
  readonly regimeKey: string[];
  readonly tipofactura: string | null;
  readonly refundReason?: string | null;
  readonly creditNoteInvoices?: readonly number[];
}

export function purchaseDocumentValues(input: {
  ref: string | null;
  isRefund: boolean;
  invoiceDate: Date | null;
  regimeCode: string | null;
  invoiceType: string | null;
  creditNoteInvoices?: readonly number[];
}): TbaiPurchaseValues {
  const values: TbaiPurchaseValues = {
    ref: input.ref,
    isRefund: input.isRefund,
    invoiceDate: input.invoiceDate,
    regimeKey: [invoiceRegimeCode(input.regimeCode)],
    tipofactura: input.invoiceType,
  };
  if (input.isRefund) {
    return {
      ...values,
      refundReason: input.invoiceType,
      creditNoteInvoices: input.creditNoteInvoices ?? [],
    };
  }
  return values;
}
