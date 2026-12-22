/**
 * EU OSS tax tag mapping, ported from Odoo 20 `l10n_eu_oss`.
 *
 * Odoo: `EU_TAG_MAP` in `odoo-old/addons/l10n_eu_oss/models/eu_tag_map.py:17-238`.
 * It answers: which tag should be applied on the OSS tax repartition line?
 * Keys are chart template names (Spain uses its four chart variants) and values
 * are xml ids of tax report lines/tags, or null.
 */

/** The four repartition-line keys of EU_TAG_MAP, in its order. */
export const OSS_REPARTITION_TAG_KEYS = [
  'invoice_base_tag',
  'invoice_tax_tag',
  'refund_base_tag',
  'refund_tax_tag',
] as const;

export type OssRepartitionTagKey = (typeof OSS_REPARTITION_TAG_KEYS)[number];

/** One EU_TAG_MAP value: an xml id or null per repartition-line key. */
export type OssTagXmlIds = Readonly<Record<OssRepartitionTagKey, string | null>>;

/** The all-null mapping Odoo uses when the chart template has no entry. */
export const EMPTY_OSS_TAG_XML_IDS: OssTagXmlIds = {
  invoice_base_tag: null,
  invoice_tax_tag: null,
  refund_base_tag: null,
  refund_tax_tag: null,
};

/** Ported EU_TAG_MAP: 32 chart templates. */
export const EU_TAG_MAP: Readonly<Record<string, OssTagXmlIds>> = {
  at: {
    invoice_base_tag: null,
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  be_comp: {
    invoice_base_tag: 'l10n_be.tax_report_line_47_tag',
    invoice_tax_tag: null,
    refund_base_tag: 'l10n_be.tax_report_line_49_tag',
    refund_tax_tag: null,
  },
  be_asso: {
    invoice_base_tag: 'l10n_be.tax_report_line_47_tag',
    invoice_tax_tag: null,
    refund_base_tag: 'l10n_be.tax_report_line_49_tag',
    refund_tax_tag: null,
  },
  bg: {
    invoice_base_tag: null,
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  hr: {
    invoice_base_tag: null,
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  cy: {
    invoice_base_tag: null,
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  cz: {
    invoice_base_tag: null,
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  dk: {
    invoice_base_tag: 'l10n_dk.account_tax_report_line_section_b_products_non_eu_tag',
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  ee: {
    invoice_base_tag: null,
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  fi: {
    invoice_base_tag: null,
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  fr: {
    invoice_base_tag: 'l10n_fr_account.tax_report_E3_tag',
    invoice_tax_tag: null,
    refund_base_tag: 'l10n_fr_account.tax_report_F8_tag',
    refund_tax_tag: null,
  },
  de_skr03: {
    invoice_base_tag: null,
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  de_skr04: {
    invoice_base_tag: null,
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  gr: {
    invoice_base_tag: null,
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  hu: {
    invoice_base_tag: null,
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  ie: {
    invoice_base_tag: null,
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  it: {
    invoice_base_tag: null,
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  lv: {
    invoice_base_tag: null,
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  lt: {
    invoice_base_tag: null,
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  lu: {
    invoice_base_tag: null,
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  mt: {
    invoice_base_tag: null,
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  nl: {
    invoice_base_tag: null,
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  pl: {
    invoice_base_tag: null,
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  pt: {
    invoice_base_tag: null,
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  ro: {
    invoice_base_tag: null,
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  sk: {
    invoice_base_tag: null,
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  si: {
    invoice_base_tag: null,
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  es_assec: {
    invoice_base_tag: 'l10n_es.mod_303_casilla_123_balance',
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  es_common: {
    invoice_base_tag: 'l10n_es.mod_303_casilla_123_balance',
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  es_full: {
    invoice_base_tag: 'l10n_es.mod_303_casilla_123_balance',
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  es_pymes: {
    invoice_base_tag: 'l10n_es.mod_303_casilla_123_balance',
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
  se: {
    invoice_base_tag: null,
    invoice_tax_tag: null,
    refund_base_tag: null,
    refund_tax_tag: null,
  },
};

/**
 * `EU_TAG_MAP.get(chart_template, {...all None})`.
 * Source: `res_company.py:213-219`.
 */
export function ossTagXmlIds(chartTemplate: string | null | undefined): OssTagXmlIds {
  return (chartTemplate ? EU_TAG_MAP[chartTemplate] : undefined) ?? EMPTY_OSS_TAG_XML_IDS;
}

/** The OSS tag added to every OSS repartition line (`l10n_eu_oss.tag_oss`). */
export const OSS_TAG_XML_ID = 'l10n_eu_oss.tag_oss';

/** Tags per repartition-line key after Odoo's recordset union. */
export type OssRepartitionTagIds = Readonly<Record<OssRepartitionTagKey, readonly string[]>>;

/**
 * The `mapping` built by `_get_oss_tags`: for each key, the country tag (when
 * set) plus the OSS tag, as a recordset union so duplicates collapse.
 *
 * Odoo resolves each xml id and, when it names an `account.report.expression`,
 * replaces it with `_get_matching_tags()` (`res_company.py:221-225`). Here the
 * ids stay opaque: `expandTag` models that resolution and defaults to the
 * identity.
 * Source: `res_company.py:201-226`.
 */
export function ossTagMapping(
  chartTemplate: string | null | undefined,
  ossTagId: string = OSS_TAG_XML_ID,
  expandTag: (xmlId: string) => readonly string[] = (xmlId) => [xmlId],
): OssRepartitionTagIds {
  const countryTags = ossTagXmlIds(chartTemplate);
  const mapping = {} as Record<OssRepartitionTagKey, readonly string[]>;
  for (const key of OSS_REPARTITION_TAG_KEYS) {
    const xmlId = countryTags[key];
    mapping[key] = [...new Set([...(xmlId ? expandTag(xmlId) : []), ossTagId])];
  }
  return mapping;
}
