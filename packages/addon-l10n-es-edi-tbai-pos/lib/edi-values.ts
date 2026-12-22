// The TicketBAI values one POS order sends to the document engine.
// Source: odoo-old/addons/l10n_es_edi_tbai_pos/models/pos_order.py:189-215.

import type { TbaiCreditNoteValues, TbaiPosAttachmentValues } from './order-values';

/**
 * A base line after the tax engine and the TicketBAI amount loop filled it.
 * The amounts are the ones `_add_base_lines_tax_amounts` writes (ported in
 * `addon-l10n-es-edi-tbai` as `addBaseLinesTaxAmounts`).
 */
export interface TbaiPosBaseLineAmounts {
  /** `1` for a sale, `-1` for a refund document (point_of_sale pos_order_line.py:288-296). */
  readonly sign: number;
  grossPriceUnit: number;
  discountAmount: number;
  priceTotal: number;
}

/** A base line before the amount loop, with the name of its source record. */
export interface TbaiPosNamedBaseLine {
  readonly recordName: string;
  name?: string;
}

/**
 * `base_line['name'] = base_line['record'].name` (pos_order.py:193-194): the
 * product name of the source record replaces the line name before the amount
 * loop uses it for the description. Odoo mutates the dicts; this returns
 * copies.
 */
export function baseLineNames<T extends TbaiPosNamedBaseLine>(
  baseLines: readonly T[],
): (T & { name: string })[] {
  return baseLines.map((baseLine) => ({ ...baseLine, name: baseLine.recordName }));
}

/**
 * The sign loop of `_l10n_es_tbai_get_values` (pos_order.py:197-201): refund
 * documents carry `sign = -1`, so the gross unit price, the discount amount
 * and the total are negated. The subtotal is not touched. Odoo mutates the
 * dicts; this returns a copy.
 */
export function signBaseLineAmounts<T extends TbaiPosBaseLineAmounts>(baseLine: T): T {
  const signed = {
    grossPriceUnit: baseLine.sign * baseLine.grossPriceUnit,
    discountAmount: baseLine.sign * baseLine.discountAmount,
    priceTotal: baseLine.sign * baseLine.priceTotal,
  };
  return { ...baseLine, ...signed };
}

/** Everything `_l10n_es_tbai_get_values` puts in the values dict. */
export interface TbaiPosValuesInput<
  TPartner,
  TTax,
  TDocument,
  TLine extends TbaiPosBaseLineAmounts,
> {
  readonly partner: TPartner;
  /** `pos.order.currency_rate`. */
  readonly currencyRate: number;
  /** `self.lines.tax_ids`, unflattened, in line order. */
  readonly taxes: readonly TTax[];
  readonly regimeCode: string | false;
  readonly baseLines: readonly TLine[];
  readonly attachment: TbaiPosAttachmentValues;
  readonly creditNote: TbaiCreditNoteValues<TDocument>;
}

/** The values dict of `_l10n_es_tbai_get_values` (pos_order.py:203-215). */
export interface TbaiPosValues<TPartner, TTax, TDocument, TLine> {
  readonly is_sale: true;
  readonly partner: TPartner;
  readonly is_simplified: true;
  readonly delivery_date: null;
  readonly attachment_name: string;
  readonly res_model: 'pos.order';
  readonly res_id: number;
  readonly is_refund: boolean;
  readonly refund_reason: 'R5';
  readonly refunded_doc: TDocument | false;
  readonly refunded_doc_invoice_date: Date | string | false;
  readonly refunded_name: string | false;
  readonly origin: 'manual';
  readonly taxes: readonly TTax[];
  readonly regime_code: string | false;
  readonly rate: number;
  readonly base_lines: TLine[];
}

/**
 * `pos.order._l10n_es_tbai_get_values` (pos_order.py:189-215): a sale,
 * always simplified, with no delivery date, the attachment and credit-note
 * values, origin `manual`, the order taxes, the regime code, the currency
 * rate and the signed base lines.
 *
 * The two steps before the sign loop stay at the boundary: the base lines
 * are prepared by `point_of_sale` and their tax amounts are filled by
 * `_add_base_lines_tax_amounts` (ported in `addon-l10n-es-edi-tbai`). The
 * caller passes base lines that already went through both.
 */
export function tbaiPosValues<TPartner, TTax, TDocument, TLine extends TbaiPosBaseLineAmounts>(
  input: TbaiPosValuesInput<TPartner, TTax, TDocument, TLine>,
): TbaiPosValues<TPartner, TTax, TDocument, TLine> {
  return {
    is_sale: true,
    partner: input.partner,
    is_simplified: true,
    delivery_date: null,
    ...input.attachment,
    ...input.creditNote,
    origin: 'manual',
    taxes: input.taxes,
    regime_code: input.regimeCode,
    rate: input.currencyRate,
    base_lines: input.baseLines.map((baseLine) => signBaseLineAmounts(baseLine)),
  };
}
