import { describe, expect, test } from 'bun:test';

import { planEgJournalOnboarding, posJournalDomain } from '@odoo/addon-l10n-eg';

describe('journal onboarding (l10n_eg account_journal.py:7-53)', () => {
  test('pins the pos.config search domain', () => {
    expect(posJournalDomain(42)).toEqual([
      '|',
      ['journal_id', '=', 42],
      ['closing_journal_id', '=', 42],
    ]);
    expect(posJournalDomain(7n)).toEqual([
      '|',
      ['journal_id', '=', 7n],
      ['closing_journal_id', '=', 7n],
    ]);
  });

  test('a non-EG journal falls back to super', () => {
    expect(
      planEgJournalOnboarding({
        countryCode: 'FR',
        isPosJournal: false,
        ediModuleState: 'installed',
        activateActionAvailable: true,
      }),
    ).toBeNull();
    expect(
      planEgJournalOnboarding({
        countryCode: null,
        isPosJournal: false,
        ediModuleState: 'installed',
        activateActionAvailable: true,
      }),
    ).toBeNull();
  });

  test('an absent or uninstallable EDI module falls back to super', () => {
    const base = { countryCode: 'EG', isPosJournal: false, activateActionAvailable: true } as const;
    expect(planEgJournalOnboarding({ ...base, ediModuleState: null })).toBeNull();
    expect(planEgJournalOnboarding({ ...base, ediModuleState: 'uninstallable' })).toBeNull();
  });

  test('a not-installed module offers its activation action when it exists', () => {
    const base = { countryCode: 'EG', isPosJournal: false, ediModuleState: 'uninstalled' } as const;
    expect(planEgJournalOnboarding({ ...base, activateActionAvailable: true })).toEqual({
      kind: 'activate',
      title: 'Activate E-Invoicing',
      actionXmlid: 'l10n_eg.action_l10n_eg_edi_eta_activate',
    });
    expect(planEgJournalOnboarding({ ...base, activateActionAvailable: false })).toBeNull();
    expect(
      planEgJournalOnboarding({
        countryCode: 'EG',
        isPosJournal: false,
        ediModuleState: 'to install',
        activateActionAvailable: true,
      }),
    ).toEqual({
      kind: 'activate',
      title: 'Activate E-Invoicing',
      actionXmlid: 'l10n_eg.action_l10n_eg_edi_eta_activate',
    });
  });

  test('an installed eta module opens the invoicing settings', () => {
    expect(
      planEgJournalOnboarding({
        countryCode: 'EG',
        isPosJournal: false,
        ediModuleState: 'installed',
        activateActionAvailable: false,
      }),
    ).toEqual({
      kind: 'settings',
      title: 'E-Invoicing Settings',
      actionXmlid: 'account.action_account_config',
    });
  });

  test('a POS journal uses the e-receipt module and settings', () => {
    expect(
      planEgJournalOnboarding({
        countryCode: 'EG',
        isPosJournal: true,
        ediModuleState: 'uninstalled',
        activateActionAvailable: true,
      }),
    ).toEqual({
      kind: 'activate',
      title: 'Activate E-Receipts',
      actionXmlid: 'l10n_eg.action_l10n_eg_edi_pos_activate',
    });
    expect(
      planEgJournalOnboarding({
        countryCode: 'EG',
        isPosJournal: true,
        ediModuleState: 'installed',
        activateActionAvailable: false,
      }),
    ).toEqual({
      kind: 'settings',
      title: 'E-Receipts Settings',
      actionXmlid: 'point_of_sale.action_pos_configuration',
    });
  });
});
