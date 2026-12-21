import { describe, expect, test } from 'bun:test';

import {
  EG_EDI_MODULES,
  EG_MODULE_STATES,
  EgLocalizationError,
  planEgEdiActivation,
  type EgEdiType,
} from '@odoo/addon-l10n-eg';

describe('EDI activation (l10n_eg res_company.py:3-23)', () => {
  test('pins the module and settings action of each EDI type', () => {
    expect(EG_EDI_MODULES).toEqual({
      eta: { module: 'l10n_eg_edi_eta', settingsXmlid: 'account.action_account_config' },
      pos: {
        module: 'l10n_eg_edi_pos',
        settingsXmlid: 'point_of_sale.action_pos_configuration',
      },
    });
  });

  test('installs only a module that is neither uninstallable nor installed', () => {
    for (const state of EG_MODULE_STATES) {
      const plan = planEgEdiActivation('eta', state);
      expect(plan.install).toBe(state !== 'uninstallable' && state !== 'installed');
    }
    expect(EG_MODULE_STATES).toEqual([
      'uninstallable',
      'uninstalled',
      'installed',
      'to upgrade',
      'to remove',
      'to install',
    ]);
  });

  test('a missing module record is not installed', () => {
    expect(planEgEdiActivation('pos', null)).toEqual({
      ediType: 'pos',
      module: 'l10n_eg_edi_pos',
      install: false,
      action: {
        type: 'ir.actions.client',
        tag: 'reload',
        params: { actionXmlid: 'point_of_sale.action_pos_configuration' },
      },
    });
  });

  test('an uninstalled module is installed and the settings action returned', () => {
    expect(planEgEdiActivation('eta', 'uninstalled')).toEqual({
      ediType: 'eta',
      module: 'l10n_eg_edi_eta',
      install: true,
      action: {
        type: 'ir.actions.client',
        tag: 'reload',
        params: { actionXmlid: 'account.action_account_config' },
      },
    });
  });

  test('an unknown EDI type fails with a typed error', () => {
    try {
      planEgEdiActivation('vat' as EgEdiType, 'installed');
      throw new Error('expected a throw');
    } catch (error) {
      expect(error).toBeInstanceOf(EgLocalizationError);
      expect((error as EgLocalizationError).code).toBe('unknown_edi_type');
    }
  });
});
