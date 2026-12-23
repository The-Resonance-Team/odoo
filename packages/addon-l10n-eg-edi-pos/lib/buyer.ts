export interface EtaBuyer {
  readonly type: string;
  readonly paymentNumber: string;
  readonly id?: string;
  readonly name?: string;
}

/**
 * `pos.order._l10n_eg_edi_pos_get_buyer_type` (models/pos_order.py:231-234):
 * a domestic (or unknown-country) buyer is a person type `P`; any other
 * country is foreign type `F`. Read from the commercial partner's country.
 */
export function etaBuyerType(commercialPartnerCountryCode: string | null | undefined): 'P' | 'F' {
  return !commercialPartnerCountryCode || commercialPartnerCountryCode === 'EG' ? 'P' : 'F';
}

export interface EtaBuyerInput {
  readonly isRefund: boolean;
  /** Required when `isRefund`: the original order's buyer block, rebuilt recursively by Odoo. */
  readonly originalBuyer?: EtaBuyer;
  readonly hasPartner: boolean;
  readonly commercialPartnerCountryCode: string | null | undefined;
  readonly amountTotal: number;
  /** `res.company._get_invoicing_threshold()` (l10n_eg_edi_eta/models/res_company.py:39-40). */
  readonly invoicingThreshold: number;
  readonly partnerNin: string | null | undefined;
  readonly partnerVat: string | null | undefined;
  readonly partnerName: string | null | undefined;
}

/**
 * `pos.order._l10n_eg_edi_pos_build_buyer` (models/pos_order.py:236-249): a
 * refund carries the original buyer block, a missing partner is a bare person
 * block, and otherwise id/name are added when the order reaches the invoicing
 * threshold or the buyer is not a domestic person. The person id is the
 * `EG_NIN` additional identifier; a foreign buyer uses the VAT.
 */
export function buildEtaBuyer(input: EtaBuyerInput): EtaBuyer {
  if (input.isRefund) {
    if (!input.originalBuyer) {
      throw new Error('A refund buyer block needs the original order buyer.');
    }
    return input.originalBuyer;
  }
  if (!input.hasPartner) {
    return { type: 'P', paymentNumber: '' };
  }
  const buyerType = etaBuyerType(input.commercialPartnerCountryCode);
  const buyer: { type: string; paymentNumber: string; id?: string; name?: string } = {
    type: buyerType,
    paymentNumber: '',
  };
  if (input.amountTotal >= input.invoicingThreshold || buyerType !== 'P') {
    buyer.id = (buyerType === 'P' ? input.partnerNin : input.partnerVat) || '';
    buyer.name = input.partnerName || '';
  }
  return buyer;
}
