// Pinned migration names of tier 10 and above, in text order (zero-padded
// tiers sort after t09_). inventory.ts appends them to HISTORY_TIER_0_TO_9.
export const HISTORY_TIER_10_UP = [
  't10_account_payment_interco__company_sidecar',
  't10_account_peppol__peppol',
  't10_account_peppol__z_secret_ciphertext',
  't10_mrp_account__wip_analytic',
  't10_mrp_subcontracting__subcontracting',
  't10_project_mrp__project_sidecars',
  't10_project_purchase__order_sidecar',
  't10_project_stock_account__picking_type_sidecar',
  't10_purchase_alternative__order_groups',
  't10_purchase_requisition__requisitions',
  't10_purchase_stock__purchase_receipts',
  't11_purchase_mrp__bom_line_sidecar',
  't11_purchase_requisition_stock__requisition_sidecars',
  't11_stock_landed_costs__landed_costs',
  't12_mrp_landed_costs__production_links',
  't12_mrp_subcontracting_purchase__production_sidecar',
  't14_mrp_subcontracting_dropshipping__dropshipping_sidecars',
] as const;
