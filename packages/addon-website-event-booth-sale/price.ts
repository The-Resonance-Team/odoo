// Public entry point: pure ports of Odoo 20 website_event_booth_sale booth
// price display decisions. Implementation lives in lib/ and is private
// (packages/README.md). docs/diff/website_event_booth_sale.md maps every
// method.

export type { BoothCategoryDataset } from './lib/booth-price';
export {
  formatBoothTotalPrice,
  isBoothTotalPriceHidden,
  parseBoothCategoryPrice,
  selectedBoothCategoryPrice,
} from './lib/booth-price';
