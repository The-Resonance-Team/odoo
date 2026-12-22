import { MlBundleError } from './errors';
import { ML_FISCAL_POSITIONS, ML_SYSCEBNL_FISCAL_POSITIONS } from './fiscal-positions';
import { ML_SYSCEBNL_TAX_GROUPS, ML_TAX_GROUPS } from './tax-groups';
import { ML_SYSCEBNL_TAXES } from './taxes-ml-syscebnl';
import { ML_TAXES } from './taxes-ml';
import type { MlFiscalPositionBundleRow, MlTaxBundleRow, MlTaxGroupBundleRow } from './types';

/** Row totals of one chart bundle. */
export interface MlBundleCounts {
  readonly taxes: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly repartitionLines: number;
  /** Distinct `account.account.tag` names referenced by the repartition lines. */
  readonly tagNames: number;
}

/** The pure definition side of one Mali chart template. */
export interface MlChartBundle {
  readonly taxes: readonly MlTaxBundleRow[];
  readonly taxGroups: readonly MlTaxGroupBundleRow[];
  readonly fiscalPositions: readonly MlFiscalPositionBundleRow[];
  readonly counts: MlBundleCounts;
  readonly tagNames: readonly string[];
}

function chartBundle(
  taxes: readonly MlTaxBundleRow[],
  taxGroups: readonly MlTaxGroupBundleRow[],
  fiscalPositions: readonly MlFiscalPositionBundleRow[],
): MlChartBundle {
  const tagNames = [
    ...new Set(taxes.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames))),
  ].sort();
  const bundle: MlChartBundle = {
    taxes,
    taxGroups,
    fiscalPositions,
    counts: {
      taxes: taxes.length,
      taxGroups: taxGroups.length,
      fiscalPositions: fiscalPositions.length,
      repartitionLines: taxes.reduce((sum, tax) => sum + tax.repartitionLines.length, 0),
      tagNames: tagNames.length,
    },
    tagNames,
  };
  verifyMlChartBundle(bundle);
  return bundle;
}

/**
 * The chart bundle of the `ml` template (company chart): the tax, tax-group
 * and fiscal-position rows of the three l10n_ml CSVs, verified at load.
 */
export const ML_CHART_BUNDLE: MlChartBundle = chartBundle(
  ML_TAXES,
  ML_TAX_GROUPS,
  ML_FISCAL_POSITIONS,
);

/**
 * The chart bundle of the `ml_syscebnl` template (association chart), from
 * the three `*-ml_syscebnl.csv` files, verified at load.
 */
export const ML_SYSCEBNL_CHART_BUNDLE: MlChartBundle = chartBundle(
  ML_SYSCEBNL_TAXES,
  ML_SYSCEBNL_TAX_GROUPS,
  ML_SYSCEBNL_FISCAL_POSITIONS,
);

/**
 * Checks the internal references of a bundle: unique xmlids per model, every
 * tax group, fiscal position and original tax resolvable inside the bundle,
 * and no empty tag name. Throws the first problem as an `MlBundleError`.
 */
export function verifyMlChartBundle(bundle: MlChartBundle): void {
  unique(
    bundle.taxes.map((tax) => tax.xmlid),
    'account.tax',
  );
  unique(
    bundle.taxGroups.map((group) => group.xmlid),
    'account.tax.group',
  );
  unique(
    bundle.fiscalPositions.map((position) => position.xmlid),
    'account.fiscal.position',
  );
  const groups = new Set(bundle.taxGroups.map((group) => group.xmlid));
  const positions = new Set(bundle.fiscalPositions.map((position) => position.xmlid));
  const taxes = new Set(bundle.taxes.map((tax) => tax.xmlid));
  for (const tax of bundle.taxes) {
    if (!groups.has(tax.taxGroupXmlid)) {
      throw new MlBundleError(
        'unknown_tax_group',
        `unknown_tax_group: ${tax.xmlid} -> ${tax.taxGroupXmlid}`,
      );
    }
    for (const position of tax.fiscalPositionXmlids) {
      if (!positions.has(position)) {
        throw new MlBundleError(
          'unknown_fiscal_position',
          `unknown_fiscal_position: ${tax.xmlid} -> ${position}`,
        );
      }
    }
    for (const original of tax.originalTaxXmlids) {
      if (!taxes.has(original)) {
        throw new MlBundleError(
          'unknown_original_tax',
          `unknown_original_tax: ${tax.xmlid} -> ${original}`,
        );
      }
    }
    for (const line of tax.repartitionLines) {
      for (const tag of line.tagNames) {
        if (tag.length === 0) {
          throw new MlBundleError('empty_tag_name', `empty_tag_name: ${tax.xmlid}`);
        }
      }
    }
  }
}

function unique(xmlids: readonly string[], model: string): void {
  const seen = new Set<string>();
  for (const xmlid of xmlids) {
    if (seen.has(xmlid)) {
      throw new MlBundleError('duplicate_xmlid', `duplicate_xmlid: ${model} ${xmlid}`);
    }
    seen.add(xmlid);
  }
}
