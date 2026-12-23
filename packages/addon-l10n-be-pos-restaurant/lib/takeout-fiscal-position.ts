/**
 * Pure port of `pos.config._create_takeaway_fiscal_position`.
 *
 * Source: l10n_be_pos_restaurant/models/pos_config.py:7-40 (Odoo 20).
 * Odoo's `config` argument is never read in the method body, so the port has
 * no config parameter. Record creation, `ir.model.data._update_xmlids` and
 * `pos.preset.write` stay with the caller: the plan carries the decisions.
 */
import type { BePosRefContext } from './refs';
import { chartTemplateRef, companyXmlid, recordRef } from './refs';

/** Bare chart xmlid of the takeaway fiscal position (pos_config.py:14, :20). */
export const TAKEOUT_FISCAL_POSITION_XMLID = 'pos_takeout_fp';
/** Bare chart xmlid of the copied takeaway tax (pos_config.py:24, :32). */
export const TAKEOUT_TAX_XMLID = 'pos_takeout_tax';
/** Name of the created fiscal position (pos_config.py:17). */
export const TAKEOUT_FISCAL_POSITION_NAME = 'Take out';
/** Suffix of the copied tax name (pos_config.py:27). */
export const TAKEOUT_TAX_NAME_SUFFIX = ' Take out';
/** Presets whose fiscal position is written (pos_config.py:37-38). */
export const TAKEOUT_PRESET_XMLIDS = [
  'pos_restaurant.pos_takeout_preset',
  'pos_restaurant.pos_delivery_preset',
] as const;
/** Taxes that must all exist before anything happens (pos_config.py:9-13). */
export const TAKEOUT_REQUIRED_TAX_XMLIDS = [
  'attn_VAT-OUT-21-L',
  'attn_VAT-OUT-12-L',
  'attn_VAT-OUT-06-L',
] as const;

/** The decisions of one `_create_takeaway_fiscal_position` run. */
export interface BeTakeoutFiscalPositionPlan {
  readonly fiscalPosition: {
    /** Company-suffixed xmlid the fiscal position is registered under. */
    readonly xmlid: string;
    /** Name used only when the fiscal position is created. */
    readonly name: string;
    /** Existing id, or null when Odoo creates the record. */
    readonly existingId: number | null;
  };
  /** The 6% tax copy; null when `pos_takeout_tax` already exists. */
  readonly taxCopy: {
    readonly xmlid: string;
    /** `<tax 6 name> Take out`, in the current language. */
    readonly name: string;
    /** Fiscal position the copy is linked to (existing or just created). */
    readonly fiscalPositionXmlid: string;
    /** `(tax_12 | tax_21).ids`, in first-occurrence order. */
    readonly originalTaxIds: readonly number[];
  } | null;
  /** `pos.preset` ids receiving `fiscal_position_id`, in union order. */
  readonly presetIds: readonly number[];
}

/** Recordset union of ids: first occurrence wins (orm/models.py `__or__`). */
function unionIds(ids: readonly number[]): number[] {
  return [...new Set(ids)];
}

/**
 * One run of pos_config.py:7-40:
 * - return null unless the 21%, 12% and 6% sale taxes all resolve;
 * - reuse `pos_takeout_fp` or create a fiscal position named 'Take out';
 * - reuse `pos_takeout_tax` or copy the 6% tax with the takeaway name, the
 *   fiscal position and the 12% and 21% taxes as its originals;
 * - write the fiscal position on the takeout and delivery presets.
 *
 * The ref lookups follow `ChartTemplate.ref`: company-suffixed first, root
 * company second, all tolerant (`raise_if_not_found=False`).
 */
export function beTakeoutFiscalPositionPlan(
  context: BePosRefContext,
): BeTakeoutFiscalPositionPlan | null {
  const tax21 = chartTemplateRef(TAKEOUT_REQUIRED_TAX_XMLIDS[0], context, false);
  const tax12 = chartTemplateRef(TAKEOUT_REQUIRED_TAX_XMLIDS[1], context, false);
  const tax6 = chartTemplateRef(TAKEOUT_REQUIRED_TAX_XMLIDS[2], context, false);
  if (!tax21 || !tax12 || !tax6) return null;

  const fiscalPosition = chartTemplateRef(TAKEOUT_FISCAL_POSITION_XMLID, context, false);
  const takeoutTax = chartTemplateRef(TAKEOUT_TAX_XMLID, context, false);
  const presetIds: number[] = [];
  for (const xmlid of TAKEOUT_PRESET_XMLIDS) {
    const preset = recordRef(xmlid, context.refs, false);
    if (preset) presetIds.push(preset.id);
  }

  const fiscalPositionXmlid = companyXmlid(TAKEOUT_FISCAL_POSITION_XMLID, context.companyId);
  return {
    fiscalPosition: {
      xmlid: fiscalPositionXmlid,
      name: TAKEOUT_FISCAL_POSITION_NAME,
      existingId: fiscalPosition ? fiscalPosition.id : null,
    },
    taxCopy: takeoutTax
      ? null
      : {
          xmlid: companyXmlid(TAKEOUT_TAX_XMLID, context.companyId),
          name: `${tax6.name}${TAKEOUT_TAX_NAME_SUFFIX}`,
          fiscalPositionXmlid,
          originalTaxIds: unionIds([tax12.id, tax21.id]),
        },
    presetIds: unionIds(presetIds),
  };
}
