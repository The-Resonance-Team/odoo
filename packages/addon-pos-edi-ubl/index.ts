// Public entry point: pure ports of Odoo 20 pos_edi_ubl (PoS order UBL 2.1)
// decisions. Implementation lives in lib/ and is private (packages/README.md).
//
// Scope: document type (invoice/credit note), config flags, UBL header node
// values, monetary total prepaid/payable patch, line item name/description
// normalization, and export constraints. The ORM/XML runtime (AbstractModel,
// dict_to_xml/lxml, env, account.edi.xml.ubl_21 delegation, tax computation
// and party/address nodes) is out of scope; docs/diff/pos_edi_ubl.md maps
// every method.

export {
  POS_EDI_UBL_VERSION,
  POS_INVOICE_TYPE_CODE,
  POS_ORDER_FIXED_TAXES_AS_ALLOWANCE_CHARGES,
  POS_ORDER_USE_COMPANY_CURRENCY,
  buildPosOrderHeaderNodes,
  buildPosOrderMonetaryTotalPatch,
  exportPosOrderConstraints,
  getPosOrderDocumentType,
  getPosOrderLineItemNameDescription,
} from './lib/pos-edi-ubl';

export type {
  PosOrderDocumentType,
  PosOrderHeaderInput,
  PosOrderLineItemNameDescription,
  PosOrderMonetaryTotalPatchInput,
} from './lib/pos-edi-ubl';
