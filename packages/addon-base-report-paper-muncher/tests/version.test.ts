import { describe, expect, test } from 'bun:test';

import {
  compareVersionKeys,
  compareVersions,
  extractVersion,
  FALLBACK_BIN_PATH,
  MIN_REQUIRED_VERSION,
  PaperMuncherError,
  paperMuncherInfo,
  parseVersion,
  resolveBinPath,
} from '../index';

// Odoo 20 source: odoo-old/addons/base_report_paper_muncher/paper_muncher.py
//   extract_version :374-379, paper_muncher :381-410.
// parseVersion is odoo/tools/parse_version.py, whose __main__ block holds the
// version chains asserted below.

describe('extractVersion', () => {
  test('reads the version from the --version output', () => {
    // paper_muncher.py:375: re.match(br'paper-muncher v([0-9]+(?:\.[0-9]+)*)', output)
    expect(extractVersion('paper-muncher v0.6.1\n')).toBe('0.6.1');
    expect(extractVersion('paper-muncher v1.2')).toBe('1.2');
    expect(extractVersion(new TextEncoder().encode('paper-muncher v0.10.2\n'))).toBe('0.10.2');
  });

  test('rejects output without the version marker', () => {
    // re.match anchors at the start, so leading text does not match either.
    expect(() => extractVersion('')).toThrow(PaperMuncherError);
    expect(() => extractVersion('v0.6')).toThrow(PaperMuncherError);
    expect(() => extractVersion('x paper-muncher v0.6')).toThrow(PaperMuncherError);
    try {
      extractVersion('nope');
    } catch (error) {
      expect((error as PaperMuncherError).code).toBe('invalid-version');
    }
  });
});

describe('parseVersion and compareVersions', () => {
  test('orders the odoo/tools/parse_version.py self-test chain', () => {
    const chain = [
      '0',
      '4.2',
      '4.2.3.4',
      '5.0.0-alpha',
      '5.0.0-rc1',
      '5.0.0-rc1.1',
      '5.0.0_rc2',
      '5.0.0_rc3',
      '5.0.0',
    ];
    for (let index = 0; index < chain.length - 1; index += 1) {
      expect(compareVersions(chain[index] as string, chain[index + 1] as string)).toBe(-1);
    }
  });

  test('orders the second self-test chain', () => {
    const chain = ['5.0.0-0_rc3', '5.0.0-1dev', '5.0.0-1'];
    for (let index = 0; index < chain.length - 1; index += 1) {
      expect(compareVersions(chain[index] as string, chain[index + 1] as string)).toBe(-1);
    }
  });

  test('treats trailing zeros as equal', () => {
    // The parse_version docstring: "2.4.0" is considered the same as "2.4".
    expect(compareVersions('2.4.0', '2.4')).toBe(0);
    expect(parseVersion('2.4.0')).toEqual(parseVersion('2.4'));
  });

  test('compares keys as Python tuples', () => {
    expect(compareVersionKeys(['a'], ['a', 'b'])).toBe(-1);
    expect(compareVersionKeys(['a', 'b'], ['a'])).toBe(1);
    expect(compareVersionKeys([], [])).toBe(0);
  });

  test('MIN_REQUIRED_VERSION is 0.6', () => {
    expect(MIN_REQUIRED_VERSION).toBe('0.6');
  });
});

describe('resolveBinPath', () => {
  test('a binary found in PATH wins', () => {
    // paper_muncher.py:387-391: find_in_path('paper-muncher') first.
    expect(resolveBinPath({ pathBin: '/usr/bin/paper-muncher', fallbackExists: false })).toBe(
      '/usr/bin/paper-muncher',
    );
  });

  test('the fallback path is used when PATH has nothing and it exists', () => {
    expect(resolveBinPath({ pathBin: null, fallbackExists: true })).toBe(FALLBACK_BIN_PATH);
    expect(resolveBinPath({ pathBin: null, fallbackExists: true, fallbackBin: '/opt/pm' })).toBe(
      '/opt/pm',
    );
  });

  test('nothing found raises like Odoo RuntimeError', () => {
    expect(() => resolveBinPath({ pathBin: null, fallbackExists: false })).toThrow(
      'paper-muncher binary not found in PATH',
    );
    try {
      resolveBinPath({ pathBin: null, fallbackExists: false });
    } catch (error) {
      expect((error as PaperMuncherError).code).toBe('bin-not-found');
    }
  });
});

describe('paperMuncherInfo', () => {
  test('a sufficient version is ok', () => {
    expect(
      paperMuncherInfo({ binPath: '/usr/bin/paper-muncher', versionOutput: 'paper-muncher v0.6' }),
    ).toEqual({
      state: 'ok',
      bin: '/usr/bin/paper-muncher',
      version: parseVersion('0.6'),
    });
  });

  test('0.6.0 is not older than 0.6', () => {
    expect(paperMuncherInfo({ binPath: 'pm', versionOutput: 'paper-muncher v0.6.0' }).state).toBe(
      'ok',
    );
  });

  test('an older version asks for install', () => {
    // paper_muncher.py:404-408: version < parse_version(MIN_REQUIRED_VERSION).
    expect(paperMuncherInfo({ binPath: 'pm', versionOutput: 'paper-muncher v0.5.9' }).state).toBe(
      'install',
    );
  });

  test('a failed probe asks for install and keeps the bin', () => {
    // paper_muncher.py:398-403: RuntimeError/OSError/SubprocessError.
    expect(paperMuncherInfo({ binPath: '/opt/pm', versionOutput: null })).toEqual({
      state: 'install',
      bin: '/opt/pm',
      version: [],
    });
  });

  test('a caller can raise the minimum version', () => {
    expect(
      paperMuncherInfo({
        binPath: 'pm',
        versionOutput: 'paper-muncher v0.6',
        minimumVersion: '1.0',
      }).state,
    ).toBe('install');
  });
});
