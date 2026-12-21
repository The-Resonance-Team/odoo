import { EG_EDI_MODULES } from './edi';
import type { EgModuleState } from './module-state';

/**
 * Journal onboarding decisions of l10n_eg account_journal.py:7-53.
 *
 * The two methods are ORM-heavy: `_l10n_eg_is_pos_journal` reads the
 * point_of_sale module state and searches pos.config (account_journal.py:7-19)
 * and `_get_onboarding_action_data` reads ir.module.module and ir.actions
 * records (account_journal.py:21-53). This module keeps the pure decisions:
 * the search domain and the action choice for already-known inputs. A null
 * result means Odoo falls back to `super()._get_onboarding_action_data()`.
 */

export type EgDomainTerm = '|' | '&' | '!' | readonly [string, string, unknown];

/** pos.config search domain of `_l10n_eg_is_pos_journal` (account_journal.py:13-18). */
export function posJournalDomain(journalId: number | bigint): readonly EgDomainTerm[] {
  return ['|', ['journal_id', '=', journalId], ['closing_journal_id', '=', journalId]];
}

export type EgOnboardingActionKind = 'activate' | 'settings';

export interface EgOnboardingAction {
  readonly kind: EgOnboardingActionKind;
  /** English source of the Odoo env._() label; translations are not ported. */
  readonly title: string;
  readonly actionXmlid: string;
}

export interface EgJournalOnboardingInput {
  /** account.journal.country_code, related to the company country. */
  readonly countryCode: string | null;
  /** `_l10n_eg_is_pos_journal` for this journal (search_count is 0 or 1). */
  readonly isPosJournal: boolean;
  /** ir.module.module state of the EDI module, null when the record is absent. */
  readonly ediModuleState: EgModuleState | null;
  /** Whether the activation server action xmlid resolves. */
  readonly activateActionAvailable: boolean;
}

const ACTIVATE = {
  eta: { xmlid: 'l10n_eg.action_l10n_eg_edi_eta_activate', title: 'Activate E-Invoicing' },
  pos: { xmlid: 'l10n_eg.action_l10n_eg_edi_pos_activate', title: 'Activate E-Receipts' },
} as const;

const SETTINGS = {
  eta: { title: 'E-Invoicing Settings' },
  pos: { title: 'E-Receipts Settings' },
} as const;

/**
 * `_get_onboarding_action_data` for an EG journal (account_journal.py:21-53):
 * a non-EG journal or an absent/uninstallable EDI module falls back to super,
 * a not-installed module offers its activation action when that action
 * exists, and an installed module opens its settings. The EDI module and
 * settings xmlids come from the same map as res_company.py (lib/edi.ts).
 */
export function planEgJournalOnboarding(
  input: EgJournalOnboardingInput,
): EgOnboardingAction | null {
  if (input.countryCode !== 'EG') return null;
  const ediType = input.isPosJournal ? 'pos' : 'eta';
  const ediModule = EG_EDI_MODULES[ediType];
  if (input.ediModuleState === null || input.ediModuleState === 'uninstallable') return null;
  if (input.ediModuleState !== 'installed') {
    const activate = ACTIVATE[ediType];
    if (!input.activateActionAvailable) return null;
    return { kind: 'activate', title: activate.title, actionXmlid: activate.xmlid };
  }
  return {
    kind: 'settings',
    title: SETTINGS[ediType].title,
    actionXmlid: ediModule.settingsXmlid,
  };
}
