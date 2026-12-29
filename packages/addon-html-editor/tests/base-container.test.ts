import { describe, expect, test } from 'bun:test';

import {
  baseContainerGlobalSelector,
  getBaseContainerSelector,
  resolveBaseContainerName,
} from '../client';

// Ported from odoo-old/addons/html_editor/static/src/utils/base_container.js
// (commit 67611077d3ee).

describe('base containers', () => {
  test('only P and DIV are supported', () => {
    expect(resolveBaseContainerName('P')).toBe('P');
    expect(resolveBaseContainerName('DIV')).toBe('DIV');
    expect(resolveBaseContainerName('SPAN')).toBe('P');
    expect(resolveBaseContainerName()).toBe('P');
  });

  test('the DIV selector carries the base container class', () => {
    expect(getBaseContainerSelector('P')).toBe('P');
    expect(getBaseContainerSelector('DIV')).toBe('DIV.o-paragraph');
    expect(getBaseContainerSelector('SPAN')).toBe('P');
  });

  test('the global selector lists both containers', () => {
    expect(baseContainerGlobalSelector).toBe(':is(P,DIV.o-paragraph)');
    expect(getBaseContainerSelector()).toBe(baseContainerGlobalSelector);
  });
});
