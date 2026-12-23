/**
 * Pure port of `pos.config.load_onboarding_restaurant_scenario`.
 *
 * Source: l10n_be_pos_restaurant/models/pos_config.py:53-60 (Odoo 20).
 * The `super()` onboarding (journal, payment methods, config creation,
 * presets, floors, demo data and session, pos_restaurant/models/pos_config.py
 * :98-135) stays with the loader; this decides only the Belgian follow-up.
 */
import type { BePosRefContext } from './refs';
import { isBelgianChartTemplate, recordRef, suffixedRefName } from './refs';
import type { BeTakeoutFiscalPositionPlan } from './takeout-fiscal-position';
import { beTakeoutFiscalPositionPlan } from './takeout-fiscal-position';

/** Ref of the restaurant config created by the onboarding (pos_config.py:57). */
export const MAIN_RESTAURANT_CONFIG_XMLID = 'pos_restaurant.pos_config_main_restaurant';

export interface BeRestaurantOnboardingContext extends BePosRefContext {
  /** `res.company.chart_template`; null when no chart is loaded. */
  readonly chartTemplate: string | null;
  /** `base.main_company` id, or null when that record does not exist. */
  readonly mainCompanyId: number | null;
}

/** The decisions of the Belgian onboarding follow-up. */
export interface BeRestaurantOnboardingPlan {
  /** `_get_suffixed_ref_name('pos_restaurant.pos_config_main_restaurant')`. */
  readonly configRefName: string;
  /** Resolved config id, or null when Odoo would not look it up or not find it. */
  readonly configId: number | null;
  /** The takeaway fiscal-position plan, when the config was found. */
  readonly takeout: BeTakeoutFiscalPositionPlan | null;
}

/**
 * One run of pos_config.py:53-60: for a Belgian chart, resolve the
 * company-suffixed restaurant config ref and, when it exists, run the
 * takeaway fiscal-position plan. A non-Belgian chart or a missing config
 * leaves `takeout` null.
 */
export function beRestaurantOnboardingPlan(
  context: BeRestaurantOnboardingContext,
): BeRestaurantOnboardingPlan {
  const configRefName = suffixedRefName(
    MAIN_RESTAURANT_CONFIG_XMLID,
    context.companyId,
    context.mainCompanyId,
  );
  if (!isBelgianChartTemplate(context.chartTemplate)) {
    return { configRefName, configId: null, takeout: null };
  }
  const config = recordRef(configRefName, context.refs, false);
  if (!config) return { configRefName, configId: null, takeout: null };
  return {
    configRefName,
    configId: config.id,
    takeout: beTakeoutFiscalPositionPlan(context),
  };
}
