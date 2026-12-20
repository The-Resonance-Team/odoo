// Chart-template defaults of Odoo 20's l10n_in
// (l10n_in/models/template_in.py, plus the Indian tax groups and state TINs of
// l10n_in/data). Pure data and mapping functions: the ORM loader is not ported.

/** A template default's target, referenced by Odoo xmlid. */
export type InTemplateRefModel =
  | 'account.account'
  | 'account.tax'
  | 'account.journal'
  | 'res.country'
  | 'res.country.group'
  | 'res.country.state';

/** One value of a chart-template default. */
export type InTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean | number }
  | { readonly kind: 'text'; readonly value: { readonly en_US: string } }
  | { readonly kind: 'ref'; readonly model: InTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type InTemplateFieldValues = Readonly<Record<string, InTemplateDefaultValue>>;

const literal = (value: string | boolean | number): InTemplateDefaultValue => ({
  kind: 'literal',
  value,
});
const text = (en_US: string): InTemplateDefaultValue => ({ kind: 'text', value: { en_US } });
const ref = (model: InTemplateRefModel, xmlid: string): InTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/** The two Indian chart templates (template_in.py:8-21). */
export const IN_CHART_TEMPLATES = {
  in: { name: 'Non-Corporate Entities' },
  in_sch3: { name: 'Corporate Entities', parent: 'in', sequence: 2 },
} as const;

/**
 * `_get_in_res_company` (template_in.py:22-49), keyed by Odoo field name. The
 * company id is the caller's: Odoo keys the mapping by self.env.company.id.
 */
export const IN_COMPANY_DEFAULTS: InTemplateFieldValues = {
  display_invoice_amount_total_words: literal(true),
  account_fiscal_country_id: ref('res.country', 'base.in'),
  bank_account_code_prefix: literal('1002'),
  cash_account_code_prefix: literal('1001'),
  transfer_account_code_prefix: literal('1008'),
  account_default_pos_receivable_account_id: ref('account.account', 'p10041'),
  income_currency_exchange_account_id: ref('account.account', 'p2013'),
  expense_currency_exchange_account_id: ref('account.account', 'p2117'),
  account_journal_early_pay_discount_loss_account_id: ref('account.account', 'p2132'),
  account_journal_early_pay_discount_gain_account_id: ref('account.account', '2012'),
  fiscalyear_last_month: literal('3'),
  account_sale_tax_id: ref('account.tax', 'sgst_sale_5'),
  account_purchase_tax_id: ref('account.tax', 'sgst_purchase_5'),
  deferred_expense_account_id: ref('account.account', 'p10084'),
  deferred_revenue_account_id: ref('account.account', 'p10085'),
  expense_account_id: ref('account.account', 'p2107'),
  income_account_id: ref('account.account', 'p20011'),
  receivable_account_id: ref('account.account', 'p10040'),
  payable_account_id: ref('account.account', 'p11211'),
  withholding_tax_base_account_id: ref('account.account', 'p100595'),
  tax_calculation_rounding_method: literal('round_per_line'),
};

/** `_get_in_account_cash_rounding` (template_in.py:50-60). */
export const IN_CASH_ROUNDING: Readonly<Record<string, InTemplateFieldValues>> = {
  cash_rounding_in_half_up: {
    name: text('Half Up'),
    rounding: literal(1),
    profit_account_id: ref('account.account', 'p213202'),
    loss_account_id: ref('account.account', 'p213201'),
  },
};

/** `_get_in_account_journal` (template_in.py:189-202): the reverse-charge purchase journal. */
export const IN_JOURNALS: Readonly<Record<string, InTemplateFieldValues>> = {
  self_invoice: {
    name: text('Self Invoice'),
    type: literal('purchase'),
    code: literal('SELF'),
    sequence: literal(7),
    default_account_id: ref('account.account', 'p2107'),
    l10n_in_self_invoice: literal(true),
  },
};

/** GST rates used by the fiscal-position tax lists (template_in.py:120). */
const GST_RATES: readonly number[] = [1, 2, 5, 12, 18, 28, 40];

/**
 * `_get_l10n_in_fiscal_tax_vals` (template_in.py:119-133): the tax xmlids a
 * fiscal position maps, by position xmlid. Unknown positions map nothing.
 */
export function inFiscalTaxXmlIds(fiscalPositionXmlId: string): readonly string[] {
  switch (fiscalPositionXmlId) {
    case 'fiscal_position_in_intra_state':
      return ['sale', 'purchase'].flatMap((taxType) =>
        GST_RATES.map((rate) => `sgst_${taxType}_${rate}`),
      );
    case 'fiscal_position_in_inter_state':
    case 'fiscal_position_in_sez':
      return ['sale', 'purchase'].flatMap((taxType) =>
        GST_RATES.map((rate) => `igst_${taxType}_${rate}`),
      );
    case 'fiscal_position_in_export':
      return [
        ...[...GST_RATES, 0].map((rate) => `igst_sale_${rate}_exp`),
        ...GST_RATES.map((rate) => `igst_purchase_${rate}`),
      ];
    case 'fiscal_position_in_lut_export':
      return [...GST_RATES, 0].map((rate) => `igst_sale_${rate}_exp_lut`);
    case 'fiscal_position_in_lut_sez':
      return [...GST_RATES, 0].map((rate) => `igst_sale_${rate}_sez_lut`);
    default:
      return [];
  }
}

/** One fiscal position value of `_get_in_account_fiscal_position` (template_in.py:61-117). */
export interface InFiscalPosition {
  readonly name: string;
  readonly sequence: number;
  readonly autoApply?: boolean;
  /** Command.set of company state ids; null is Odoo's False. */
  readonly stateIds?: readonly number[] | null;
  readonly countryId?: 'base.in';
  readonly countryGroupId?: string;
  readonly note?: string;
  readonly taxXmlIds: readonly string[];
}

/**
 * `_get_in_account_fiscal_position` (template_in.py:61-117). The intra-state
 * name follows the company state; SEZ/export/LUT positions exist only for a
 * main company. For a branch Odoo prefixes every key with the company xmlid
 * (pass it as branchPrefix).
 */
export function inFiscalPositions(input: {
  readonly companyState: { readonly id: number; readonly name: string } | null;
  readonly hasParent: boolean;
  readonly foreignStateId: number;
  readonly branchPrefix?: string | null;
}): Readonly<Record<string, InFiscalPosition>> {
  const key = (name: string): string =>
    input.branchPrefix ? `${input.branchPrefix}${name}` : name;
  const stateIds = input.companyState ? [input.companyState.id] : null;
  const positions: Record<string, InFiscalPosition> = {
    [key('fiscal_position_in_intra_state')]: {
      name: input.companyState ? `Within ${input.companyState.name}` : 'Intra State',
      sequence: 1,
      autoApply: true,
      stateIds,
      countryId: 'base.in',
      taxXmlIds: inFiscalTaxXmlIds('fiscal_position_in_intra_state'),
    },
    [key('fiscal_position_in_inter_state')]: {
      name: 'Inter State',
      sequence: 2,
      autoApply: true,
      countryGroupId: 'l10n_in.inter_state_group',
      taxXmlIds: inFiscalTaxXmlIds('fiscal_position_in_inter_state'),
    },
  };
  if (!input.hasParent) {
    const exportNote =
      'SUPPLY MEANT FOR EXPORT/SUPPLY TO SEZ UNIT OR SEZ DEVELOPER FOR AUTHORISED OPERATIONS ON PAYMENT OF INTEGRATED TAX.';
    const lutNote =
      'SUPPLY MEANT FOR EXPORT/SUPPLY TO SEZ UNIT OR SEZ DEVELOPER FOR AUTHORISED OPERATIONS UNDER BOND OR LETTER OF UNDERTAKING WITHOUT PAYMENT OF INTEGRATED TAX.';
    Object.assign(positions, {
      [key('fiscal_position_in_sez')]: {
        name: 'Special Economic Zone (SEZ)',
        sequence: 3,
        autoApply: true,
        stateIds: [input.foreignStateId],
        countryId: 'base.in',
        note: exportNote,
        taxXmlIds: inFiscalTaxXmlIds('fiscal_position_in_sez'),
      },
      [key('fiscal_position_in_export')]: {
        name: 'Export',
        sequence: 4,
        autoApply: true,
        note: exportNote,
        taxXmlIds: inFiscalTaxXmlIds('fiscal_position_in_export'),
      },
      [key('fiscal_position_in_lut_sez')]: {
        name: 'SEZ - LUT (WOP)',
        sequence: 5,
        stateIds: [input.foreignStateId],
        countryId: 'base.in',
        note: lutNote,
        taxXmlIds: inFiscalTaxXmlIds('fiscal_position_in_lut_sez'),
      },
      [key('fiscal_position_in_lut_export')]: {
        name: 'Export - LUT (WOP)',
        sequence: 6,
        note: lutNote,
        taxXmlIds: inFiscalTaxXmlIds('fiscal_position_in_lut_export'),
      },
    });
  }
  return positions;
}

/** One row of l10n_in/data/template/account.tax.group-in.csv. */
export interface InTaxGroup {
  readonly xmlid: string;
  readonly name: string;
  readonly countryId: 'base.in';
  readonly sequence: number | null;
}

/** The Indian GST/TDS/TCS tax groups (account.tax.group-in.csv:2-11). */
export const IN_TAX_GROUPS: readonly InTaxGroup[] = [
  { xmlid: 'sgst_group', name: 'SGST/UTGST', countryId: 'base.in', sequence: null },
  { xmlid: 'cgst_group', name: 'CGST', countryId: 'base.in', sequence: null },
  { xmlid: 'igst_group', name: 'IGST', countryId: 'base.in', sequence: null },
  { xmlid: 'cess_group', name: 'CESS', countryId: 'base.in', sequence: null },
  { xmlid: 'gst_group', name: 'GST', countryId: 'base.in', sequence: null },
  { xmlid: 'exempt_group', name: 'Exempt', countryId: 'base.in', sequence: null },
  { xmlid: 'nil_rated_group', name: 'Nil Rated', countryId: 'base.in', sequence: null },
  {
    xmlid: 'non_gst_supplies_group',
    name: 'Non GST Supplies',
    countryId: 'base.in',
    sequence: null,
  },
  { xmlid: 'tcs_it_act_25_group', name: 'TCS', countryId: 'base.in', sequence: 90 },
  { xmlid: 'tds_it_act_25_group', name: 'TDS', countryId: 'base.in', sequence: 90 },
];

/**
 * GST state TINs from l10n_in/data/res_country_state_data.xml (base states
 * plus the Other Territory '97' and Foreign Country '96' records). The key is
 * the two-digit GSTIN prefix, the value the state xmlid.
 */
export const IN_STATE_TINS: Readonly<Record<string, string>> = {
  '01': 'base.state_in_jk',
  '02': 'base.state_in_hp',
  '03': 'base.state_in_pb',
  '04': 'base.state_in_ch',
  '05': 'base.state_in_uk',
  '06': 'base.state_in_hr',
  '07': 'base.state_in_dl',
  '08': 'base.state_in_rj',
  '09': 'base.state_in_up',
  '10': 'base.state_in_br',
  '11': 'base.state_in_sk',
  '12': 'base.state_in_ar',
  '13': 'base.state_in_nl',
  '14': 'base.state_in_mn',
  '15': 'base.state_in_mz',
  '16': 'base.state_in_tr',
  '17': 'base.state_in_ml',
  '18': 'base.state_in_as',
  '19': 'base.state_in_wb',
  '20': 'base.state_in_jh',
  '21': 'base.state_in_od',
  '22': 'base.state_in_cg',
  '23': 'base.state_in_mp',
  '24': 'base.state_in_gj',
  '26': 'base.state_in_dn',
  '27': 'base.state_in_mh',
  '29': 'base.state_in_ka',
  '30': 'base.state_in_ga',
  '31': 'base.state_in_ld',
  '32': 'base.state_in_kl',
  '33': 'base.state_in_tn',
  '34': 'base.state_in_py',
  '35': 'base.state_in_an',
  '36': 'base.state_in_ts',
  '37': 'base.state_in_ap',
  '38': 'base.state_in_la',
  '96': 'l10n_in.state_in_oc',
  '97': 'l10n_in.state_in_ot',
};
