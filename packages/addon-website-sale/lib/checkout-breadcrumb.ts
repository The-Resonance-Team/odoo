// Checkout breadcrumb selection, shared with the checkout step navigation.
// Odoo 20 source: odoo-old/addons/website_sale/models/website.py:1138-1190.

import { getStepByHref } from './checkout-steps';
import type { CheckoutStep } from './checkout-steps';

/** Optional extra-information step href (website_sale data). */
export const EXTRA_INFO_STEP_HREF = '/shop/extra_info';

export interface ExtraStepCategoryInput {
  /** website.extra_step_category_ids. */
  readonly restrictedCategoryIds: readonly number[];
  /** public category ids of the cart lines. */
  readonly orderCategoryIds: readonly number[];
  /** Whether a category matches `child_of` the restricted categories. */
  readonly isChildOf: (categoryId: number, restrictedCategoryIds: readonly number[]) => boolean;
}

/**
 * `_cart_has_extra_step_category` (:1179-1188): without restricted categories
 * the extra step is always relevant, otherwise at least one cart category must
 * be a child of a restricted category.
 */
export function cartHasExtraStepCategory(input: ExtraStepCategoryInput): boolean {
  if (input.restrictedCategoryIds.length === 0) return true;
  return input.orderCategoryIds.some((categoryId) =>
    input.isChildOf(categoryId, input.restrictedCategoryIds),
  );
}

/** `_get_allowed_checkout_steps_domain` (:1173-1177) as a predicate. */
export function getAllowedCheckoutSteps(
  steps: readonly CheckoutStep[],
  websiteId: number,
  hasExtraStepCategory: boolean,
): CheckoutStep[] {
  return steps.filter(
    (step) =>
      step.websiteId === websiteId &&
      step.isPublished === true &&
      (hasExtraStepCategory || step.stepHref !== EXTRA_INFO_STEP_HREF),
  );
}

/** `_get_breadcrumb_checkout_steps_domain` (:1168-1171) plus the sequence order. */
export function getBreadcrumbCheckoutSteps(
  steps: readonly CheckoutStep[],
  websiteId: number,
  hasExtraStepCategory: boolean,
): CheckoutStep[] {
  return getAllowedCheckoutSteps(steps, websiteId, hasExtraStepCategory)
    .filter((step) => step.showInBreadcrumb === true)
    .sort((a, b) => a.sequence - b.sequence);
}

/**
 * `_get_next_breadcrumb_step_href` (:1148-1158): no href on the address step
 * (the submit route redirects) and a skip flag for the checkout step.
 */
export function getNextBreadcrumbStepHref(
  href: string,
  nextStepHref?: string | false | null,
): string | false {
  if (href === '/shop/address') return false;
  if (nextStepHref === '/shop/checkout') return '/shop/checkout?try_skip_step=true';
  return nextStepHref || false;
}

/** Rendering values of `_get_checkout_step_values` (:1106-1128). */
export interface CheckoutStepValues {
  readonly currentStepHref: string | false;
  readonly previousStep?: CheckoutStep;
  readonly nextStep?: CheckoutStep;
  readonly nextStepHref: string | false;
}

/**
 * `_get_checkout_step_values` (:1106-1128): the address step is a hidden part
 * of the checkout step for the current/previous/next lookups, but the next
 * href is computed from the href as given.
 */
export function getCheckoutStepValues(input: {
  readonly href: string;
  readonly steps: readonly CheckoutStep[];
  readonly websiteId: number;
  readonly hasExtraStepCategory: boolean;
}): CheckoutStepValues {
  const breadcrumb = getBreadcrumbCheckoutSteps(
    input.steps,
    input.websiteId,
    input.hasExtraStepCategory,
  );
  const href = input.href === '/shop/address' ? '/shop/checkout' : input.href;
  const current = getStepByHref(input.steps, href, input.websiteId);
  const nextStep = breadcrumb.find((step) => step.sequence > (current?.sequence ?? 0));
  const previousStep = [...breadcrumb]
    .reverse()
    .find((step) => step.sequence < (current?.sequence ?? 0));
  return {
    currentStepHref: current?.stepHref ?? false,
    previousStep,
    nextStep,
    nextStepHref: getNextBreadcrumbStepHref(
      input.href,
      breadcrumb.find((step) => step.sequence > (current?.sequence ?? 0))?.stepHref,
    ),
  };
}
