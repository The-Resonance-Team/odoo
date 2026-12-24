// Public entry point: pure ports of Odoo 20 sale_mrp_margin. Implementation
// lives in lib/ and is private (packages/README.md). At the pinned commit
// (67611077d3ee), sale_mrp_margin is a glue addon with no Python model code or
// JavaScript: __init__.py is a license header and __manifest__.py only declares
// depends ['sale_mrp', 'sale_stock_margin']. Every behavior asserted by its
// tests comes from those inherited addons, not from this package, so this entry
// point exports nothing; docs/diff/sale_mrp_margin.md records the evidence.

export {};
