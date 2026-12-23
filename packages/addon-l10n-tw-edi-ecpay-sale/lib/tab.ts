import { isTwEcpayEnabled, type TwEcpayCompany } from './company';

export interface EcpayTabInvisibleInput {
  /** `partner_id.commercial_partner_id.is_company`; the caller resolves it. */
  readonly commercialPartnerIsCompany: boolean;
  readonly company: TwEcpayCompany;
}

/**
 * l10n_tw_edi_ecpay_sale/models/sale_order.py:78-82
 * `_compute_l10n_tw_edi_so_ecpay_tab_invisible`: the ECPay tab is hidden for
 * a company partner, or when the company is not a Taiwanese
 * ECPay-enabled company. `partner_id.commercial_partner_id` resolution is
 * the caller's.
 */
export function computeEcpayTabInvisible(input: EcpayTabInvisibleInput): boolean {
  return input.commercialPartnerIsCompany || !isTwEcpayEnabled(input.company);
}
