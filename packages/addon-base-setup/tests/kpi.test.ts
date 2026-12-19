import { describe, expect, test } from 'bun:test';

import {
  checkCredentialsLimit,
  collectKpiProviderSummaries,
  defaultKpiSummary,
  isDatabaseVersionCompatible,
  MAX_KPI_CREDENTIALS,
  planKpiProviders,
} from '../index';
import type { KpiProviderEntry } from '../index';

// Source: odoo-old/addons/base_setup/controllers/kpi.py and
// odoo-old/addons/base_setup/models/kpi_provider.py (Odoo 20 @ 67611077d3ee).
// The Odoo cases below name the test they transcribe.

describe('kpi.provider.get_kpi_summary (kpi_provider.py:8-25)', () => {
  test('the base hook has no KPI', () => {
    expect(defaultKpiSummary()).toEqual([]);
  });
});

describe('_get_kpi_providers (kpi.py:20-71)', () => {
  // transcribes tests/test_kpi_controller.py
  // TestKpiProviderLoading.test_get_kpi_providers_parsing_and_filtering
  test('only valid, callable hooks survive and invalid ones warn in order', () => {
    const func = () => undefined;
    const rootFunc = () => undefined;
    const fakeModule = { func, root_func: rootFunc };
    const imports: Array<[string, string]> = [];

    const plan = planKpiProviders(
      [
        {
          name: 'test_addon',
          kpiProviders: [
            'sub.module:func',
            ':root_func',
            'invalidformat',
            'module.only:',
            '.bad:func',
          ],
        },
      ],
      (addon, modulePath) => {
        imports.push([addon, modulePath]);
        return fakeModule;
      },
    );

    expect(plan.providers).toHaveLength(2);
    expect(plan.providers.map((entry) => entry.addon)).toEqual(['test_addon', 'test_addon']);
    expect(plan.providers.map((entry) => entry.hook)).toEqual(['sub.module:func', ':root_func']);
    expect(plan.providers[0]?.provider).toBe(func);
    expect(plan.providers[1]?.provider).toBe(rootFunc);
    // The empty function name is checked after the import, as in Odoo.
    expect(imports).toEqual([
      ['test_addon', 'sub.module'],
      ['test_addon', ''],
      ['test_addon', 'module.only'],
    ]);
    expect(plan.warnings).toEqual([
      "Invalid KPI provider hook path 'invalidformat' in addon 'test_addon'. Expected formats are 'pkg.module:function' or ':function'.",
      "KPI provider 'module.only:' from addon 'test_addon' has an empty function name.",
      "Invalid KPI provider hook path '.bad:func' in addon 'test_addon'. Expected formats are 'pkg.module:function' or ':function'.",
    ]);
    expect(plan.failures).toEqual([]);
  });

  test('a missing attribute is an import failure', () => {
    const plan = planKpiProviders([{ name: 'addon', kpiProviders: ['mod:missing'] }], () => ({}));
    expect(plan.providers).toEqual([]);
    expect(plan.failures).toHaveLength(1);
    expect(plan.failures[0]?.addon).toBe('addon');
    expect(plan.failures[0]?.hook).toBe('mod:missing');
  });

  test('a raising import is a failure and the next hook continues', () => {
    const plan = planKpiProviders(
      [{ name: 'addon', kpiProviders: ['bad:fn', ':ok'] }],
      (_addon, modulePath) => {
        if (modulePath === 'bad') {
          throw new Error('boom');
        }
        return { ok: () => 'ok' };
      },
    );
    expect(plan.providers.map((entry) => entry.hook)).toEqual([':ok']);
    expect(plan.failures.map((failure) => failure.hook)).toEqual(['bad:fn']);
  });

  test('a non-callable attribute warns and is dropped', () => {
    const plan = planKpiProviders([{ name: 'addon', kpiProviders: ['mod:value'] }], () => ({
      value: 3,
    }));
    expect(plan.providers).toEqual([]);
    expect(plan.warnings).toEqual(["KPI provider 'mod:value' from addon 'addon' is not callable."]);
  });

  test('a missing manifest is skipped', () => {
    const plan = planKpiProviders([null, undefined], () => ({}));
    expect(plan).toEqual({ providers: [], warnings: [], failures: [] });
  });
});

describe('_db_kpi_summary provider loop (kpi.py:107-124)', () => {
  // transcribes tests/test_kpi_controller.py
  // KpiTest.test_get_kpi_summary_partial_provider_failure
  test('a failing provider becomes an error entry and the others still run', () => {
    const providers: KpiProviderEntry[] = [
      { addon: 'working_module', hook: ':working_provider', provider: () => ['working result'] },
      {
        addon: 'broken_module',
        hook: 'pkg.module:broken_provider',
        provider: () => {
          throw new Error('boom');
        },
      },
      {
        addon: 'another_working_module',
        hook: ':another_provider',
        provider: () => ['another result'],
      },
    ];

    const result = collectKpiProviderSummaries(
      providers,
      (entry) => entry.provider() as readonly unknown[],
    );

    expect(result.kpi_summary).toEqual(['working result', 'another result']);
    expect(result.errors).toEqual([
      {
        addon: 'broken_module',
        kpi_provider: 'pkg.module:broken_provider',
        message:
          "get_kpi_summary error in addon 'broken_module', provider 'pkg.module:broken_provider'",
      },
    ]);
  });

  test('results are extended in provider order', () => {
    const providers: KpiProviderEntry[] = [
      { addon: 'a', hook: ':a', provider: () => ['1', '2'] },
      { addon: 'b', hook: ':b', provider: () => ['3'] },
    ];
    const result = collectKpiProviderSummaries(
      providers,
      (entry) => entry.provider() as readonly unknown[],
    );
    expect(result.kpi_summary).toEqual(['1', '2', '3']);
    expect(result.errors).toEqual([]);
  });
});

describe('_db_kpi_summary version guard (kpi.py:94-100)', () => {
  // transcribes KpiTest.test_get_kpi_summary_with_version_mismatch
  test('a database is ignored unless its version starts with the release series', () => {
    expect(isDatabaseVersionCompatible('saas~9.11.1.0', 'saas~9.11')).toBe(true);
    expect(isDatabaseVersionCompatible('saas~9.10.1.0', 'saas~9.11')).toBe(false);
    expect(isDatabaseVersionCompatible('17.0', 'saas~9.11')).toBe(false);
  });
});

describe('KpiController.kpi_summary credential guard (kpi.py:166-167)', () => {
  // transcribes KpiTest.test_get_kpi_summary_limits_credentials_count
  test('more than 500 credentials is refused', () => {
    expect(MAX_KPI_CREDENTIALS).toBe(500);
    expect(checkCredentialsLimit(501)).toBe('Too many credentials');
  });

  test('500 credentials or fewer pass', () => {
    expect(checkCredentialsLimit(500)).toBeNull();
    expect(checkCredentialsLimit(0)).toBeNull();
  });
});
