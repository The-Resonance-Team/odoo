import type { GroupTaxInput, TaxInput } from '@odoo/pkg-tax';

/**
 * Document-to-compute materialization (ADR 0011). Intentional new behavior of
 * this rewrite: Odoo has no rate versions and computes straight from the tax
 * records. The adapter reads a document, resolves its document date, maps its
 * taxes through its fiscal position and materializes each tax's complete
 * shared configuration for the version in effect on that date.
 */

export type DocumentKind = 'account_move' | 'sale_order' | 'purchase_order' | 'pos_order';

export interface MaterializeRequest {
  readonly documentKind: DocumentKind;
  readonly documentId: bigint;
}

export interface MaterializedTaxes {
  /** The document date that selected the versions ('YYYY-MM-DD'). */
  readonly documentDate: string;
  /** Null when the document has no company (account_move.company_id is nullable). */
  readonly companyId: bigint | null;
  readonly currencyId: bigint | null;
  /** `is_refund` for computeAll: out_refund / in_refund moves; false for orders. */
  readonly isRefund: boolean;
  /** `document_tax_mode`; null when the document has none. */
  readonly documentTaxMode: 'tax_included' | 'tax_excluded' | null;
  /** The company's `tax_calculation_rounding_method` (Odoo default round_per_line). */
  readonly roundingMethod: 'round_per_line' | 'round_globally';
  /** `res.currency.rounding` of the document currency (Odoo default 0.01). */
  readonly precisionRounding: number;
  /** Materialized taxes in document order, duplicates removed. */
  readonly taxes: readonly (TaxInput | GroupTaxInput)[];
}
