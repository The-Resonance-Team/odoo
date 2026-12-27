// Public surface of @odoo/addon-pos-sale-margin: Odoo 20 pos_sale_margin
// report bridge (report/sale_report.py). The ORM/report SQL wiring stays in
// the caller; this package exposes the pure POS margin computation.

export {
  computePosReportMargin,
  selectPosMarginValue,
} from './lib/pos-sale-margin';

export type { PosMarginLine, PosMarginInput } from './lib/pos-sale-margin';
