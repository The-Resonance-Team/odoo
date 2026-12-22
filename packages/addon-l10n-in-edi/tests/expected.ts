// Expected e-invoice payloads transcribed from the Odoo 20 test
// l10n_in_edi/tests/test_edi_json.py (Odoo 20 @ 67611077d3ee). Odoo's JSON
// `false` for an unset Char is `null` here (documented in the ledger).
import type { EdiInvoiceJson, EdiItem } from '@odoo/addon-l10n-in-edi';

export const sellerDetails = {
  Addr1: 'Khodiyar Chowk',
  Loc: 'Amreli',
  Pin: 365220,
  Stcd: '24',
  Addr2: 'Sala Number 3',
  LglNm: 'Default Company',
  GSTIN: '24AAGCC7144L6ZE',
};

export const buyerDetails = {
  Addr1: 'Karansinhji Rd',
  Loc: 'Rajkot',
  Pin: 360001,
  Stcd: '24',
  Addr2: 'Karanpara',
  POS: '24',
  LglNm: 'Partner Intra State',
  GSTIN: '24ABCPM8965E1ZE',
};

export const itemProductA: EdiItem = {
  SlNo: '1',
  PrdDesc: 'product_a',
  IsServc: 'N',
  HsnCd: '111111',
  Qty: 1.0,
  Unit: 'UNT',
  UnitPrice: 1000.0,
  TotAmt: 1000.0,
  Discount: 100.0,
  AssAmt: 900.0,
  GstRt: 5.0,
  IgstAmt: 0.0,
  CgstAmt: 22.5,
  SgstAmt: 22.5,
  CesRt: 0.0,
  CesAmt: 0.0,
  CesNonAdvlAmt: 0.0,
  StateCesRt: 0.0,
  StateCesAmt: 0.0,
  StateCesNonAdvlAmt: 0.0,
  OthChrg: 0.0,
  TotItemVal: 945.0,
};

export const itemWithCess: EdiItem = {
  SlNo: '2',
  PrdDesc: 'product_with_cess',
  IsServc: 'N',
  HsnCd: '333333',
  Qty: 1.0,
  Unit: 'UNT',
  UnitPrice: 1000.0,
  TotAmt: 1000.0,
  Discount: 100.0,
  AssAmt: 900.0,
  GstRt: 12.0,
  IgstAmt: 0.0,
  CgstAmt: 54.0,
  SgstAmt: 54.0,
  CesRt: 5.0,
  CesAmt: 45.0,
  CesNonAdvlAmt: 1.59,
  StateCesRt: 0.0,
  StateCesAmt: 0.0,
  StateCesNonAdvlAmt: 0.0,
  OthChrg: 0.0,
  TotItemVal: 1054.59,
};

export const expectedTaxableInvoice: EdiInvoiceJson = {
  Version: '1.1',
  TranDtls: { TaxSch: 'GST', SupTyp: 'B2B', RegRev: 'N', IgstOnIntra: 'N' },
  DocDtls: { Typ: 'INV', No: 'INV/18-19/0001', Dt: '01/01/2019' },
  SellerDtls: sellerDetails,
  BuyerDtls: buyerDetails,
  ItemList: [itemProductA, itemWithCess],
  ValDtls: {
    AssVal: 1800.0,
    CgstVal: 76.5,
    SgstVal: 76.5,
    IgstVal: 0.0,
    CesVal: 46.59,
    StCesVal: 0.0,
    Discount: 0.0,
    RndOffAmt: 0.0,
    TotInvVal: 1999.59,
  },
};
