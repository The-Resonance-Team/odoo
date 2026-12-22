// TicketBAI pre-send validators and the domains they search.
// Source: odoo-old/addons/l10n_es_edi_tbai/models/l10n_es_edi_tbai_document.py:103-164.

import type { TbaiAgency } from './agencies';
import type { TbaiDocumentState } from './state';

/** The fields of `l10n_es_edi_tbai.document` the chain check reads. */
export interface TbaiChainHead {
  readonly name: string;
  readonly state: TbaiDocumentState;
}

/** The company configuration `_check_can_post` reads. */
export interface TbaiCompanyConfig {
  readonly hasCertificate: boolean;
  readonly taxAgency: TbaiAgency | null;
  readonly hasVat: boolean;
  readonly isFreelancer: boolean;
  readonly epigrafe: string | null;
}

/** The document values `_check_can_post` reads (produced by `_l10n_es_tbai_get_values`). */
export interface CheckCanPostInput {
  readonly company: TbaiCompanyConfig;
  readonly isCancel: boolean;
  readonly isSale: boolean;
  /** `tax_ids` of each base line, truthy when the line has at least one tax. */
  readonly baseLinesHaveTax: readonly boolean[];
  readonly chainHead: TbaiChainHead | null;
  /** `chain_head_doc == self` in Odoo; defaults to false. */
  readonly isChainHeadSelf?: boolean;
  readonly partnerHasNif: boolean | null;
  readonly isSimplified: boolean;
  readonly taxesWithoutScope: readonly string[];
  readonly isRefund: boolean;
  readonly refundedDoc: { readonly state: TbaiDocumentState } | null;
  readonly refundedDocInvoiceDate: Date | null;
  readonly refundedName: string | null;
  readonly hasEarlierChainedDocument: boolean;
  readonly refundReason: string | null;
}

/** `_l10n_es_tbai_get_last_chained_document` domain (res_company.py:168-180). */
export interface ChainedDocumentDomain {
  readonly chainIndex: { readonly notEqual: 0 };
  readonly companyId: number;
}

export function lastChainedDocumentDomain(companyId: number): ChainedDocumentDomain {
  return { chainIndex: { notEqual: 0 }, companyId };
}

/**
 * The reversal search domain of `_check_can_post`
 * (l10n_es_edi_tbai_document.py:151-157), ordered by date and limited to one.
 */
export interface EarlierChainedDocumentDomain {
  readonly date: { readonly lessThan: Date };
  readonly companyId: number;
  readonly chainIndex: { readonly notEqual: 0 };
}

export function earlierChainedDocumentDomain(input: {
  companyId: number;
  date: Date;
}): EarlierChainedDocumentDomain {
  return {
    date: { lessThan: input.date },
    companyId: input.companyId,
    chainIndex: { notEqual: 0 },
  };
}

/**
 * `_check_can_post` (l10n_es_edi_tbai_document.py:103-164): the first blocking
 * error as a message, or `null` when the document may be posted. Order matters:
 * configuration, then sale-specific checks (line taxes, chain head, foreign
 * customer tax scope, reversal source), then the vendor credit-note reason.
 */
export function checkCanPost(input: CheckCanPostInput): string | null {
  const company = input.company;
  if (!company.hasCertificate) return 'Please configure the certificate for TicketBAI.';
  if (!company.taxAgency) return 'Please specify a tax agency on your company for TicketBAI.';
  if (!company.hasVat) return 'Please configure the Tax ID on your company for TicketBAI.';
  if (company.taxAgency === 'bizkaia' && company.isFreelancer && !company.epigrafe) {
    return (
      'In order to use Ticketbai Batuz for freelancers, you will need to configure the ' +
      'Epigrafe or Main Activity.  In this version, you need to go in debug mode to ' +
      "Settings > Technical > System Parameters and set the parameter 'l10n_es_edi_tbai.epigrafe'" +
      'to your epigrafe number. You can find them in ' +
      'https://www.batuz.eus/fitxategiak/batuz/lroe/batuz_lroe_lista_epigrafes_v1_0_3.xlsx'
    );
  }

  if (input.isSale && !input.isCancel) {
    if (input.baseLinesHaveTax.some((hasTax) => !hasTax)) {
      return 'There should be at least one tax set on each line in order to send to TicketBAI.';
    }
    const chainHead = input.chainHead;
    if (chainHead && !input.isChainHeadSelf && chainHead.state !== 'accepted') {
      return `TicketBAI: Cannot post invoice while chain head (${chainHead.name}) has not been posted`;
    }
    if (
      input.partnerHasNif !== null &&
      !input.partnerHasNif &&
      !input.isSimplified &&
      input.taxesWithoutScope.length > 0
    ) {
      return (
        'In case of a foreign customer, you need to configure the tax scope on taxes:\n' +
        input.taxesWithoutScope.join('\n')
      );
    }
    if (input.isRefund) {
      if (input.refundedDoc && input.refundedDoc.state === 'to_send') {
        return 'TicketBAI: Cannot post a reversal document while the source document has not been posted';
      }
      if (!input.refundedDoc) {
        if (!input.refundedName || !input.refundedDocInvoiceDate) {
          return 'TicketBAI: For reversal documents without a source invoice in Odoo, you must provide the original invoice number and date';
        }
        if (input.hasEarlierChainedDocument) {
          return 'TicketBAI: Cannot post a reversal document while the source document has not been posted';
        }
      }
    }
  } else if (!input.isSale && !input.isCancel && input.isRefund && !input.refundReason) {
    return 'Refund reason must be specified (TicketBAI)';
  }
  return null;
}
