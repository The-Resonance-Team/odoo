import { describe, expect, test } from 'bun:test';

import { installAssetBridge, loadClassicScripts } from '../src/core/asset-loader';

describe('installAssetBridge', () => {
  test('loads a local bundle in Odoo order and keeps the HTTP loader for unknown names', async () => {
    const calls: string[] = [];
    const target = {
      loadBundle: async (name: string) => {
        calls.push(`http:${name}`);
        return ['remote'];
      },
    };
    const bundles = {
      'web.local': {
        hash: '0123456789abcdef',
        classic: async () => {
          calls.push('classic');
          return { scripts: ['a.js', 'b.js'] };
        },
        modules: async () => {
          calls.push('modules');
        },
        styles: async () => {
          calls.push('styles');
        },
        templates: async () => {
          calls.push('templates');
        },
      },
    };
    const uninstall = installAssetBridge({
      target,
      bundles,
      loadScripts: async (urls) => {
        calls.push(`scripts:${urls.join(',')}`);
      },
    });
    expect(await target.loadBundle('web.local')).toEqual([]);
    expect(calls).toEqual(['classic', 'scripts:a.js,b.js', 'modules', 'styles', 'templates']);
    expect(await target.loadBundle('web.remote')).toEqual(['remote']);
    expect(calls.slice(-1)).toEqual(['http:web.remote']);
    uninstall();
    await target.loadBundle('web.local');
    expect(calls.slice(-1)).toEqual(['http:web.local']);
  });
});

describe('loadClassicScripts', () => {
  test('appends one script tag per url, waiting for each load', async () => {
    const appended: string[] = [];
    const document = {
      createElement: () => ({
        set src(value: string) {
          this._src = value;
        },
        _src: '',
      }),
      head: {
        appendChild: (script: { _src: string; onload?: () => void }) => {
          appended.push(script._src);
          script.onload?.();
        },
      },
    };
    await loadClassicScripts(['a.js', 'b.js'], document as unknown as Document);
    expect(appended).toEqual(['a.js', 'b.js']);
  });
});
