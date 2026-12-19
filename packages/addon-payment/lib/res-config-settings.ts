// `res.config.settings` payment behavior.
// Source: Odoo 20 addons/payment/wizards/res_config_settings.py.

/** The provider fields the settings compute reads. */
export interface ProviderConfigCandidate {
  readonly id: number;
  readonly name: string;
  readonly moduleState: string | null;
  readonly isPublished: boolean;
  readonly sequence: number;
  readonly companyId: number | null;
}

/**
 * `_compute_installed_provider_id` (res_config_settings.py:19-30) with
 * `_get_installed_providers_domain` (:36-44): the first installed provider
 * compatible with the company, in `payment.provider` order
 * (`module_state desc, is_published desc, sequence, name`). Every candidate
 * is installed, so the order reduces to publication, sequence and name.
 */
export function findInstalledProvider(
  providers: readonly ProviderConfigCandidate[],
  companyAncestorIds: readonly number[],
): ProviderConfigCandidate | null {
  const ancestors = new Set(companyAncestorIds);
  const installed = providers.filter(
    (provider) =>
      provider.moduleState === 'installed' &&
      (provider.companyId === null || ancestors.has(provider.companyId)),
  );
  installed.sort(
    (left, right) =>
      Number(right.isPublished) - Number(left.isPublished) ||
      left.sequence - right.sequence ||
      (left.name < right.name ? -1 : left.name > right.name ? 1 : 0),
  );
  return installed[0] ?? null;
}

/** `action_view_installed_provider` (res_config_settings.py:46-55). */
export function buildViewInstalledProviderAction(providerId: number): Record<string, unknown> {
  return {
    type: 'ir.actions.act_window',
    view_mode: 'form',
    res_model: 'payment.provider',
    views: [[false, 'form']],
    res_id: providerId,
  };
}
