// Shared vocabulary for the stock_account valuation ports.
// Source: odoo-old/addons/stock_account/models/ (pinned Odoo 20 checkout).

/** product.category.property_cost_method / company.cost_method. */
export type CostMethod = 'standard' | 'fifo' | 'average';

/** product.category.property_valuation / product.valuation. */
export type ValuationMode = 'standard' | 'periodic' | 'real_time';
