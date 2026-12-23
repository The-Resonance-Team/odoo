/**
 * myDATA delivery-note payload values from Odoo 20
 * `l10n_gr_edi_delivery_note/models/stock_picking.py:182-316`.
 *
 * Odoo renders these dictionaries through the `l10n_gr_edi.mydata_invoice`
 * QWeb template; the template and the ORM are not ported, only the values
 * they receive.
 */
import {
  pickingAddressValues,
  type DeliveryNoteAddressValues,
  type DeliveryNoteParty,
} from './address-values';
import type { GreeceDocumentState } from './picking-documents';

/** One stock move of a delivery note. */
export interface DeliveryNoteLineInput {
  quantity: number;
  /** `l10n_gr_edi_measurement_unit`, see `measurementUnit`. */
  measurementUnit: string | null;
  productName: string;
}

/** One delivery note (stock picking) as the payload builder reads it. */
export interface DeliveryNotePickingInput {
  /** Odoo database id; pickings are processed by ascending id. */
  id: number;
  name: string;
  /** Odoo `date_done`, a naive UTC datetime. */
  dateDone: Date | string;
  movePurpose: string | null;
  otherMovePurpose: string | null;
  vehicleNumber: string | null;
  loading: {
    street: string | null;
    number: string | null;
    zip: string | null;
    city: string | null;
  };
  delivery: {
    street: string | null;
    number: string | null;
    zip: string | null;
    city: string | null;
  };
  moves: readonly DeliveryNoteLineInput[];
  company: DeliveryNoteParty;
  partner: DeliveryNoteParty;
}

/** One `details` entry: a physical item, so every amount is zero and VAT category is 8. */
export interface DeliveryNoteDetailValues {
  line_number: number;
  quantity: number;
  unit_of_measure: string | null;
  item_description: string;
  net_value: 0;
  vat_amount: 0;
  vat_category: 8;
  icls: { category: 'category3'; type: ''; amount: 0 }[];
}

/** The values Odoo passes to one `mydata_invoice` rendering for a delivery note. */
export interface DeliveryNoteInvoiceValues extends DeliveryNoteAddressValues {
  header_series: string;
  header_aa: string;
  header_issue_date: string;
  header_dispatch_time: string;
  header_invoice_type: '9.3';
  header_move_purpose: string | null;
  header_other_move_purpose_title: string | null;
  header_vehicle_number: string | null;
  loading_street: string | null;
  loading_number: string | null;
  loading_postal_code: string | null;
  loading_city: string | null;
  delivery_street: string | null;
  delivery_number: string | null;
  delivery_postal_code: string | null;
  delivery_city: string | null;
  details: DeliveryNoteDetailValues[];
  summary_total_net_value: 0;
  summary_total_vat_amount: 0;
  summary_total_withheld_amount: 0;
  summary_total_fees_amount: 0;
  summary_total_stamp_duty_amount: 0;
  summary_total_other_taxes_amount: 0;
  summary_total_deductions_amount: 0;
  summary_total_gross_value: 0;
  summary_icls: { category: 'category3'; type: ''; amount: 0 }[];
}

const pad2 = (value: number): string => String(value).padStart(2, '0');

/**
 * The date and time parts Odoo formats with `strftime`
 * (stock_picking.py:284-285).
 *
 * Odoo `date_done` is a naive UTC datetime and `strftime` reads its fields.
 * A JS Date is an instant, so it is read in UTC; a string is read as the Odoo
 * datetime text (`YYYY-MM-DD HH:MM:SS[.ffffff]`, microseconds dropped).
 */
function dateDoneParts(dateDone: Date | string): { date: string; time: string } {
  if (typeof dateDone === 'string') {
    const match = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/.exec(dateDone);
    if (!match) {
      throw new Error(`Unsupported Odoo datetime string: ${dateDone}`);
    }
    return { date: match[1], time: match[2] };
  }
  return {
    date: `${dateDone.getUTCFullYear()}-${pad2(dateDone.getUTCMonth() + 1)}-${pad2(dateDone.getUTCDate())}`,
    time: `${pad2(dateDone.getUTCHours())}:${pad2(dateDone.getUTCMinutes())}:${pad2(dateDone.getUTCSeconds())}`,
  };
}

/**
 * Detail values of one delivery-note line.
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/stock_picking.py:264-278`: a
 * delivery note tracks physical items, so net value, VAT amount and the
 * classification amount are hardcoded to 0, VAT category is 8 (not subject
 * to VAT) and the only classification is `category3`.
 */
export function pickingDetailValues(
  input: DeliveryNoteLineInput & { lineNo: number },
): DeliveryNoteDetailValues {
  return {
    line_number: input.lineNo,
    quantity: input.quantity,
    unit_of_measure: input.measurementUnit,
    item_description: input.productName,
    net_value: 0,
    vat_amount: 0,
    vat_category: 8,
    icls: [{ category: 'category3', type: '', amount: 0 }],
  };
}

/**
 * Values of one `mydata_invoice` rendering for a delivery note.
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/stock_picking.py:252-316`
 * (`_l10n_gr_edi_get_pickings_xml_vals`, per picking): the name is split on
 * `/` into series (all but the last part, joined with `_`) and serial number
 * (last part), the issue date and dispatch time come from `date_done`, the
 * invoice type is `9.3` (delivery note), every summary total is 0 and the
 * summary classification is `category3`. The address values are appended by
 * `pickingAddressValues`. Odoo's `__move__` mapping key is not part of the
 * payload and is not returned.
 */
export function pickingXmlValues(input: DeliveryNotePickingInput): DeliveryNoteInvoiceValues {
  const { date, time } = dateDoneParts(input.dateDone);
  const nameParts = input.name.split('/');
  return {
    header_series: nameParts.slice(0, -1).join('_'),
    header_aa: nameParts[nameParts.length - 1],
    header_issue_date: date,
    header_dispatch_time: time,
    header_invoice_type: '9.3',
    header_move_purpose: input.movePurpose,
    header_other_move_purpose_title: input.otherMovePurpose,
    header_vehicle_number: input.vehicleNumber,
    loading_street: input.loading.street,
    loading_number: input.loading.number,
    loading_postal_code: input.loading.zip,
    loading_city: input.loading.city,
    delivery_street: input.delivery.street,
    delivery_number: input.delivery.number,
    delivery_postal_code: input.delivery.zip,
    delivery_city: input.delivery.city,
    details: input.moves.map((move, index) => pickingDetailValues({ ...move, lineNo: index + 1 })),
    summary_total_net_value: 0,
    summary_total_vat_amount: 0,
    summary_total_withheld_amount: 0,
    summary_total_fees_amount: 0,
    summary_total_stamp_duty_amount: 0,
    summary_total_other_taxes_amount: 0,
    summary_total_deductions_amount: 0,
    summary_total_gross_value: 0,
    summary_icls: [{ category: 'category3', type: '', amount: 0 }],
    ...pickingAddressValues({ company: input.company, partner: input.partner }),
  };
}

/**
 * Values of one `mydata_invoice` document, which may hold several delivery
 * notes.
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/stock_picking.py:259-316`
 * (`_l10n_gr_edi_get_pickings_xml_vals`): the pickings are processed in
 * ascending `id` order (`self.sorted(key='id')`).
 */
export function pickingsXmlValues(pickings: readonly DeliveryNotePickingInput[]): {
  invoice_values_list: DeliveryNoteInvoiceValues[];
} {
  return {
    invoice_values_list: [...pickings]
      .sort((first, second) => first.id - second.id)
      .map((picking) => pickingXmlValues(picking)),
  };
}

/** Values the delivery-slip PDF report reads from a sent document. */
export interface DeliveryNoteReportValues {
  barcode_src?: string;
  mydata_mark?: string | null;
}

/**
 * Python `urllib.parse.quote_plus` with the default empty safe set: letters,
 * digits and `_.-~` stay, a space becomes `+` and everything else is
 * percent-encoded. `encodeURIComponent` leaves `!'()*` alone, so those are
 * encoded explicitly. Odoo calls `urlencode` on the barcode parameters
 * (stock_picking.py:188-194).
 */
function quotePlus(value: string): string {
  return encodeURIComponent(value)
    .replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%20/g, '+');
}

/**
 * Barcode URL and myDATA mark for the delivery-slip PDF.
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/stock_picking.py:182-199`
 * (`_l10n_gr_edi_get_extra_invoice_report_values`): the first document in
 * model order is read; only a `delivery_note_sent` one adds values, as
 * `/report/barcode/?` plus `urlencode` of QR type, quiet 0, the myDATA URL and
 * a 180x180 size, plus the mark. Anything else adds nothing (empty object).
 * Odoo would stringify an unset URL as `None`; here it is the empty string.
 */
export function deliveryNoteReportValues(
  document: {
    state: GreeceDocumentState;
    mydataUrl?: string | null;
    mydataMark?: string | null;
  } | null,
): DeliveryNoteReportValues {
  if (!document || document.state !== 'delivery_note_sent') {
    return {};
  }
  const params: readonly (readonly [string, string])[] = [
    ['barcode_type', 'QR'],
    ['quiet', '0'],
    ['value', document.mydataUrl ?? ''],
    ['width', '180'],
    ['height', '180'],
  ];
  const query = params.map(([key, value]) => `${quotePlus(key)}=${quotePlus(value)}`).join('&');
  return {
    barcode_src: `/report/barcode/?${query}`,
    mydata_mark: document.mydataMark ?? null,
  };
}
