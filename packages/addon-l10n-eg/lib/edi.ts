import { EgLocalizationError } from './errors';
import type { EgModuleState } from './module-state';

/**
 * EDI module map of l10n_eg res_company.py:3-6 and the reload action it
 * returns (models/res_company.py:12-23).
 *
 * `_l10n_eg_action_activate_edi(edi_type)` installs the EDI module of the type
 * when it is neither uninstallable nor installed, then opens the settings
 * action. This module ports the decision; button_immediate_install and
 * env.ref are ORM operations and stay with the caller.
 */
export type EgEdiType = 'eta' | 'pos';

export interface EgEdiModule {
  readonly module: string;
  readonly settingsXmlid: string;
}

export const EG_EDI_MODULES: Readonly<Record<EgEdiType, EgEdiModule>> = {
  eta: { module: 'l10n_eg_edi_eta', settingsXmlid: 'account.action_account_config' },
  pos: {
    module: 'l10n_eg_edi_pos',
    settingsXmlid: 'point_of_sale.action_pos_configuration',
  },
};

export interface EgReloadAction {
  readonly type: 'ir.actions.client';
  readonly tag: 'reload';
  /**
   * Odoo stores the integer id of the settings action in params.action_id;
   * the pure port keeps the xmlid the caller resolves.
   */
  readonly params: { readonly actionXmlid: string };
}

export interface EgEdiActivationPlan {
  readonly ediType: EgEdiType;
  readonly module: string;
  /** True when the module should be installed before opening the settings. */
  readonly install: boolean;
  readonly action: EgReloadAction;
}

/**
 * The pure part of `_l10n_eg_action_activate_edi`: a missing module record or
 * an uninstallable/installed module is not installed, any other state is
 * (res_company.py:16-18), and the reload action always targets the settings
 * action of the type. An unknown type is a Python KeyError in Odoo; here it is
 * a typed `unknown_edi_type` error.
 */
export function planEgEdiActivation(
  ediType: EgEdiType,
  moduleState: EgModuleState | null,
): EgEdiActivationPlan {
  const ediModule: EgEdiModule | undefined = EG_EDI_MODULES[ediType];
  if (!ediModule) {
    throw new EgLocalizationError('unknown_edi_type', 'unknown_edi_type: ' + String(ediType));
  }
  return {
    ediType,
    module: ediModule.module,
    install: moduleState !== null && moduleState !== 'uninstallable' && moduleState !== 'installed',
    action: {
      type: 'ir.actions.client',
      tag: 'reload',
      params: { actionXmlid: ediModule.settingsXmlid },
    },
  };
}
