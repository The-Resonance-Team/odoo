// Pure classification-code decisions for Malaysian e-invoicing.
// Sources:
//   odoo-old/addons/l10n_my_edi/models/product_template.py
//   odoo-old/addons/l10n_my_edi/models/account_move_line.py
//   odoo-old/addons/l10n_my_edi/models/account_edi_xml_ubl_my.py

export interface ClassificationCode {
  readonly code: string;
  readonly label: string;
}

/**
 * `CLASSIFICATION_CODES_LIST` (product_template.py:4-78): the MyInvois
 * classification codes. They are a selection on product templates and
 * invoice lines.
 */
export const CLASSIFICATION_CODES: readonly ClassificationCode[] = [
  { code: '001', label: '(001) Breastfeeding equipment ' },
  { code: '002', label: '(002) Child care centres and kindergartens fees' },
  { code: '003', label: '(003) Computer, smartphone or tablet' },
  { code: '004', label: '(004) Consolidated e-Invoice ' },
  {
    code: '005',
    label:
      '(005) Construction materials (as specified under Fourth Schedule of the Lembaga Pembangunan Industri Pembinaan Malaysia Act 1994)',
  },
  { code: '006', label: '(006) Disbursement' },
  { code: '007', label: '(007) Donation' },
  { code: '008', label: '(008) -Commerce - e-Invoice to buyer / purchaser' },
  { code: '009', label: '(009) e-Commerce - Self-billed e-Invoice to seller, logistics, etc. ' },
  { code: '010', label: '(010) Education fees' },
  { code: '011', label: '(011) Goods on consignment (Consignor)' },
  { code: '012', label: '(012) Goods on consignment (Consignee)' },
  { code: '013', label: '(013) Gym membership' },
  { code: '014', label: '(014) Insurance - Education and medical benefits' },
  { code: '015', label: '(015) Insurance - Takaful or life insurance' },
  { code: '016', label: '(016) Interest and financing expenses' },
  { code: '017', label: '(017) Internet subscription' },
  { code: '018', label: '(018) Land and building' },
  {
    code: '019',
    label:
      '(019) Medical examination for learning disabilities and early intervention or rehabilitation treatments of learning disabilities',
  },
  { code: '020', label: '(020) Medical examination or vaccination expenses' },
  { code: '021', label: '(021) Medical expenses for serious diseases' },
  { code: '022', label: '(022) Others' },
  {
    code: '023',
    label: '(023) Petroleum operations (as defined in Petroleum (Income Tax) Act 1967)',
  },
  { code: '024', label: '(024) Private retirement scheme or deferred annuity scheme' },
  { code: '025', label: '(025) Motor vehicle' },
  {
    code: '026',
    label:
      '(026) Subscription of books / journals / magazines / newspapers / other similar publications',
  },
  { code: '027', label: '(027) Reimbursement' },
  { code: '028', label: '(028) Rental of motor vehicle' },
  {
    code: '029',
    label:
      '(029) EV charging facilities (Installation, rental, sale / purchase or subscription fees) ',
  },
  { code: '030', label: '(030) Repair and maintenance' },
  { code: '031', label: '(031) Research and development' },
  { code: '032', label: '(032) Foreign income' },
  { code: '033', label: '(033) Self-billed - Betting and gaming' },
  { code: '034', label: '(034) Self-billed - Importation of goods' },
  { code: '035', label: '(035) Self-billed - Importation of services' },
  { code: '036', label: '(036) Self-billed - Others' },
  { code: '037', label: '(037) Self-billed - Monetary payment to agents, dealers or distributors' },
  {
    code: '038',
    label:
      '(038) Fees related to sports equipment, facility rentals, competition registration, and training imposed by registered sports organizations under the Sports Development Act 1997',
  },
  { code: '039', label: '(039) Supporting equipment for disabled person' },
  { code: '040', label: '(040) Voluntary contribution to approved provident fund ' },
  { code: '041', label: '(041) Dental examination or treatment' },
  { code: '042', label: '(042) Fertility treatment' },
  {
    code: '043',
    label: '(043) Treatment and home care nursing, daycare centres and residential care centers',
  },
  { code: '044', label: '(044) Vouchers, gift cards, loyalty points, etc' },
  {
    code: '045',
    label: '(045) Self-billed - Non-monetary payment to agents, dealers or distributors',
  },
];

/**
 * `_compute_l10n_my_edi_classification_code` (account_move_line.py:28-37):
 * once the invoice has a MyInvois state the code is frozen; a downpayment line
 * has no product and defaults to '022', otherwise the product template's code
 * wins over the line's own.
 */
export function lineClassificationCode(input: {
  readonly moveEdiState?: string | null;
  readonly isDownpayment: boolean;
  readonly productClassificationCode?: string | null;
  readonly lineClassificationCode?: string | null;
}): string | null {
  if (input.moveEdiState) {
    return input.lineClassificationCode ?? null;
  }
  if (input.isDownpayment) {
    return '022';
  }
  return input.productClassificationCode || input.lineClassificationCode || null;
}

/**
 * The `cac:CommodityClassification` code (account_edi_xml_ubl_my.py:535-567):
 * consolidated documents (and their refunds) always use '004', otherwise the
 * line code wins over the product template code.
 */
export function commodityClassificationCode(input: {
  readonly isConsolidated: boolean;
  readonly isConsolidatedRefund: boolean;
  readonly lineClassificationCode?: string | null;
  readonly productClassificationCode?: string | null;
}): string | null {
  if (input.isConsolidated || input.isConsolidatedRefund) {
    return '004';
  }
  return input.lineClassificationCode || input.productClassificationCode || null;
}

/** The `cbc:ItemClassificationCode` `listID` attribute (account_edi_xml_ubl_my.py:566). */
export const CLASSIFICATION_LIST_ID = 'CLASS';
