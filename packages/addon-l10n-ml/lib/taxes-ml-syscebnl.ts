import type {
  MlDocumentType,
  MlRepartitionBundleRow,
  MlRepartitionType,
  MlTaxBundleRow,
  MlTaxTypeUse,
  MlTranslatedText,
} from './types';

interface RepartitionOptions {
  /** `account.account` xmlid of the repartition line. */
  readonly account?: string;
  /** Raw `tag_ids` cell; `||` separates several tags. */
  readonly tags?: string;
  /** `factor_percent`; Odoo's default 100 when the cell is empty. */
  readonly factorPercent?: number;
}

const rep = (
  repartitionType: MlRepartitionType,
  documentType: MlDocumentType,
  options: RepartitionOptions = {},
): MlRepartitionBundleRow => ({
  repartitionType,
  documentType,
  accountXmlid: options.account ?? null,
  tagNames: options.tags ? options.tags.split('||') : [],
  factorPercent: options.factorPercent ?? 100,
});

interface TaxOptions {
  readonly nameFr?: string;
  readonly description?: MlTranslatedText;
  readonly invoiceLabel?: string;
  /** Raw `amount_type` cell; empty means Odoo's `percent` default. */
  readonly amountType?: string;
  readonly originalTaxXmlids?: readonly string[];
}

const tax = (
  xmlid: string,
  name: string,
  amount: string,
  typeTaxUse: MlTaxTypeUse,
  taxGroupXmlid: string,
  fiscalPositionXmlids: readonly string[],
  repartitionLines: readonly MlRepartitionBundleRow[],
  options: TaxOptions = {},
): MlTaxBundleRow => ({
  xmlid,
  name: options.nameFr ? { en_US: name, fr_FR: options.nameFr } : { en_US: name },
  description: options.description ?? null,
  invoiceLabel: options.invoiceLabel ?? null,
  amount,
  amountType: options.amountType ?? 'percent',
  typeTaxUse,
  taxGroupXmlid,
  fiscalPositionXmlids,
  originalTaxXmlids: options.originalTaxXmlids ?? [],
  repartitionLines,
});

/**
 * `account.tax` rows of l10n_ml
 * `data/template/account.tax-ml_syscebnl.csv` (11 taxes, 52 repartition
 * lines), for the association chart.
 *
 * The rows mirror the company chart row for row; only the ids are prefixed
 * (`syscebnl_`) and the repartition accounts are the association accounts
 * `syscebnl_443` / `syscebnl_445` instead of `pcg_4431` / `pcg_4452`.
 */
export const ML_SYSCEBNL_TAXES: readonly MlTaxBundleRow[] = [
  tax(
    'syscebnl_tva_sale_18',
    '18%',
    '18.0',
    'sale',
    'syscebnl_tax_group_18',
    ['syscebnl_fiscal_position_template_1'],
    [
      rep('base', 'invoice', { tags: 'base_18' }),
      rep('tax', 'invoice', { account: 'syscebnl_443', tags: 'tax_18' }),
      rep('base', 'refund', { tags: 'base_18' }),
      rep('tax', 'refund', { account: 'syscebnl_443', tags: 'tax_18' }),
    ],
  ),
  tax(
    'syscebnl_tva_purchase_18',
    '18%',
    '18.0',
    'purchase',
    'syscebnl_tax_group_18',
    ['syscebnl_fiscal_position_template_1'],
    [
      rep('base', 'invoice', { tags: 'purc_base' }),
      rep('tax', 'invoice', { account: 'syscebnl_445', tags: 'purc_tax' }),
      rep('base', 'refund', { tags: 'purc_base' }),
      rep('tax', 'refund', { account: 'syscebnl_445', tags: 'purc_tax' }),
    ],
  ),
  tax(
    'syscebnl_tva_sale_5',
    '5%',
    '5.0',
    'sale',
    'syscebnl_tax_group_5',
    ['syscebnl_fiscal_position_template_1'],
    [
      rep('base', 'invoice', { tags: 'base_5' }),
      rep('tax', 'invoice', { account: 'syscebnl_443', tags: 'tax_5' }),
      rep('base', 'refund', { tags: 'base_5' }),
      rep('tax', 'refund', { account: 'syscebnl_443', tags: 'tax_5' }),
    ],
  ),
  tax(
    'syscebnl_tva_purchase_5',
    '5%',
    '5.0',
    'purchase',
    'syscebnl_tax_group_5',
    ['syscebnl_fiscal_position_template_1'],
    [
      rep('base', 'invoice', { tags: 'purc_base' }),
      rep('tax', 'invoice', { account: 'syscebnl_445', tags: 'purc_tax' }),
      rep('base', 'refund', { tags: 'purc_base' }),
      rep('tax', 'refund', { account: 'syscebnl_445', tags: 'purc_tax' }),
    ],
  ),
  tax(
    'syscebnl_tva_export_0',
    '0% EX',
    '0.0',
    'sale',
    'syscebnl_tax_group_0',
    ['syscebnl_fiscal_position_template_2'],
    [
      rep('base', 'invoice', { tags: 'export' }),
      rep('tax', 'invoice'),
      rep('base', 'refund', { tags: 'export' }),
      rep('tax', 'refund'),
    ],
    {
      description: { en_US: '0% (export)', fr_FR: '0% (exportation)' },
      amountType: '',
      originalTaxXmlids: ['syscebnl_tva_sale_5', 'syscebnl_tva_sale_18'],
    },
  ),
  tax(
    'syscebnl_tva_import_18',
    '18% EX',
    '18.0',
    'purchase',
    'syscebnl_tax_group_18',
    ['syscebnl_fiscal_position_template_2'],
    [
      rep('base', 'invoice', { tags: 'base_18_rc||purc_base' }),
      rep('tax', 'invoice', { account: 'syscebnl_443', tags: 'tax_18', factorPercent: -100 }),
      rep('tax', 'invoice', { account: 'syscebnl_445', tags: 'purc_tax' }),
      rep('base', 'refund', { tags: 'base_18_rc' }),
      rep('tax', 'refund', { account: 'syscebnl_443', tags: 'tax_18', factorPercent: -100 }),
      rep('tax', 'refund', { account: 'syscebnl_445', tags: 'purc_tax' }),
    ],
    {
      description: { en_US: '18% (import)', fr_FR: '18% (importation)' },
      amountType: '',
      originalTaxXmlids: ['syscebnl_tva_purchase_18'],
    },
  ),
  tax(
    'syscebnl_tva_self_delivery_18',
    '18% SD',
    '18.0',
    'purchase',
    'syscebnl_tax_group_18',
    ['syscebnl_fiscal_position_template_1'],
    [
      rep('base', 'invoice', { tags: 'base_lasm_18||purc_base' }),
      rep('tax', 'invoice', { account: 'syscebnl_443', tags: 'tax_lasm_18', factorPercent: -100 }),
      rep('tax', 'invoice', { account: 'syscebnl_445', tags: 'purc_tax' }),
      rep('base', 'refund', { tags: 'base_lasm_18' }),
      rep('tax', 'refund', { account: 'syscebnl_443', tags: 'tax_lasm_18', factorPercent: -100 }),
      rep('tax', 'refund', { account: 'syscebnl_445', tags: 'purc_tax' }),
    ],
    {
      nameFr: '18% LASM',
      description: { en_US: '18% (self delivery)', fr_FR: '18% (livraison à soi-même)' },
      invoiceLabel: 'False',
      amountType: '',
    },
  ),
  tax(
    'syscebnl_tva_self_delivery_5',
    '5% SD',
    '5.0',
    'purchase',
    'syscebnl_tax_group_5',
    ['syscebnl_fiscal_position_template_1'],
    [
      rep('base', 'invoice', { tags: 'base_lasm_5||purc_base' }),
      rep('tax', 'invoice', { account: 'syscebnl_443', tags: 'tax_lasm_5', factorPercent: -100 }),
      rep('tax', 'invoice', { account: 'syscebnl_445', tags: 'purc_tax' }),
      rep('base', 'refund', { tags: 'base_lasm_5' }),
      rep('tax', 'refund', { account: 'syscebnl_443', tags: 'tax_lasm_5', factorPercent: -100 }),
      rep('tax', 'refund', { account: 'syscebnl_445', tags: 'purc_tax' }),
    ],
    {
      nameFr: '5% LASM',
      description: { en_US: '5% (self delivery)', fr_FR: '5% (livraison à soi-même)' },
      invoiceLabel: 'False',
      amountType: '',
    },
  ),
  tax(
    'syscebnl_tva_import_5',
    '5% EX',
    '5.0',
    'purchase',
    'syscebnl_tax_group_5',
    ['syscebnl_fiscal_position_template_2'],
    [
      rep('base', 'invoice', { tags: 'base_5_rc||purc_base' }),
      rep('tax', 'invoice', { account: 'syscebnl_443', tags: 'tax_5', factorPercent: -100 }),
      rep('tax', 'invoice', { account: 'syscebnl_445', tags: 'purc_tax' }),
      rep('base', 'refund', { tags: 'base_5_rc' }),
      rep('tax', 'refund', { account: 'syscebnl_443', tags: 'tax_5', factorPercent: -100 }),
      rep('tax', 'refund', { account: 'syscebnl_445', tags: 'purc_tax' }),
    ],
    {
      description: { en_US: '5% (import)', fr_FR: '5% (importation)' },
      amountType: '',
      originalTaxXmlids: ['syscebnl_tva_purchase_5'],
    },
  ),
  tax(
    'syscebnl_tva_exempt_0',
    '0%',
    '0.0',
    'sale',
    'syscebnl_tax_group_0',
    ['syscebnl_fiscal_position_template_1'],
    [
      rep('base', 'invoice', { tags: 'sale_exempt' }),
      rep('tax', 'invoice'),
      rep('base', 'refund', { tags: 'sale_exempt' }),
      rep('tax', 'refund'),
    ],
    {
      description: { en_US: '0% (exempt)', fr_FR: '0% (exonéré)' },
      amountType: '',
    },
  ),
  tax(
    'syscebnl_tva_purchase_exempt_0',
    '0%',
    '0.0',
    'purchase',
    'syscebnl_tax_group_0',
    ['syscebnl_fiscal_position_template_1'],
    [rep('base', 'invoice'), rep('tax', 'invoice'), rep('base', 'refund'), rep('tax', 'refund')],
    {
      description: { en_US: '0% (exempt)', fr_FR: '0% (exonéré)' },
      amountType: '',
    },
  ),
];
