import type { PartnerDisplayNameOptions } from '@odoo/addon-base';

/** Display options of the addon display-name port (Odoo context keys). */
export type PartnerDisplayOptions = PartnerDisplayNameOptions;

export interface PartnerReadOptions {
  /** Language for translated JSON fields (country name), default en_US. */
  readonly language?: string;
  /** Odoo display-name context options; defaults to the plain complete name. */
  readonly display?: PartnerDisplayOptions;
}

/** Read one partner by id. */
export interface PartnerReadInput extends PartnerReadOptions {
  readonly id: bigint;
  /**
   * Company record-rule scope. When set, only a partner of that company or a
   * shared partner (company_id NULL) is visible; anything else reads as not
   * found. The full Odoo rule (partner_share and company hierarchy) is not
   * modelled.
   */
  readonly companyId?: bigint;
}

/** Read a page of partners, ordered by id. */
export interface PartnerListInput extends PartnerReadOptions {
  readonly companyId?: bigint;
  /** Odoo active_test default: archived partners are skipped unless false. */
  readonly activeOnly?: boolean;
  readonly limit?: number;
  readonly offset?: number;
}

export interface PartnerReadResult {
  readonly id: bigint;
  readonly name: string | null;
  readonly type: string | null;
  readonly isCompany: boolean | null;
  readonly active: boolean | null;
  readonly companyId: bigint | null;
  readonly parentId: bigint | null;
  /** Resolved through the parent chain with computeCommercialPartner. */
  readonly commercialPartnerId: bigint;
  /** _get_complete_name (res.partner.py:473-485). */
  readonly completeName: string;
  /** _compute_display_name with the requested context options. */
  readonly displayName: string;
  /** _display_address (res.partner.py:1328-1341). */
  readonly address: string;
  readonly addressWithoutName: string;
  readonly email: string | null;
  readonly phone: string | null;
  readonly countryCode: string | null;
}

export interface PartnerPage {
  readonly items: readonly PartnerReadResult[];
  readonly total: number;
  readonly limit: number;
  readonly offset: number;
}
