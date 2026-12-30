import { describe, expect, test } from 'bun:test';

import {
  registerTemplateFile,
  type TemplateDocument,
  type TemplateNode,
  type TemplateSink,
} from '../src/template-registration';

// Unit-only evidence: plain node/sink doubles for the DOMParser document and
// @web/core/templates functions. They exercise the registration seam actually
// called by src/templates-registry.js; they do not prove DOMParser, XPath or
// OWL inheritance resolution, which stays in real-browser verification.
type Attrs = Record<string, string>;

function node(attrs: Attrs, outerHTML?: string): TemplateNode {
  const text = Object.entries(attrs)
    .map(([key, value]) => ` ${key}="${value}"`)
    .join('');
  return {
    getAttribute: (name) => attrs[name] ?? null,
    outerHTML: outerHTML ?? `<t${text}/>`,
  };
}

function doc(...children: TemplateNode[]): TemplateDocument {
  return { documentElement: { children } };
}

interface Call {
  readonly method: 'registerTemplate' | 'registerTemplateExtension';
  readonly first: string;
  readonly url: string;
  readonly xml: string;
}

function sink(): TemplateSink & { readonly calls: Call[] } {
  const calls: Call[] = [];
  return {
    calls,
    registerTemplate: (name, url, xml) => {
      calls.push({ method: 'registerTemplate', first: name, url, xml });
    },
    registerTemplateExtension: (inheritFrom, url, xml) => {
      calls.push({ method: 'registerTemplateExtension', first: inheritFrom, url, xml });
    },
  };
}

describe('registerTemplateFile', () => {
  test('registers the real failing named primary templates as templates, in order', () => {
    // Attribute shapes copied from web/core/dialog/dialog.xml,
    // web/webclient/actions/action_dialog.xml and web/views/list/list_cog_menu.xml.
    const dialog = node({ 't-name': 'web.Dialog' }, '<t t-name="web.Dialog">...</t>');
    const header = node(
      {
        't-name': 'web.ActionDialog.header',
        't-inherit': 'web.Dialog.header',
        't-inherit-mode': 'primary',
      },
      '<t t-name="web.ActionDialog.header" t-inherit="web.Dialog.header" t-inherit-mode="primary">...</t>',
    );
    const actionDialog = node(
      { 't-name': 'web.ActionDialog', 't-inherit': 'web.Dialog', 't-inherit-mode': 'primary' },
      '<t t-name="web.ActionDialog" t-inherit="web.Dialog" t-inherit-mode="primary">...</t>',
    );
    const cogMenu = node(
      { 't-name': 'web.ListCogMenu', 't-inherit': 'web.CogMenu' },
      '<t t-name="web.ListCogMenu" t-inherit="web.CogMenu">...</t>',
    );
    const target = sink();
    const registered = new Set<string>();

    registerTemplateFile(
      doc(dialog, header, actionDialog, cogMenu),
      'web/list.xml',
      target,
      registered,
    );

    expect(target.calls.map((call) => [call.method, call.first])).toEqual([
      ['registerTemplate', 'web.Dialog'],
      ['registerTemplate', 'web.ActionDialog.header'],
      ['registerTemplate', 'web.ActionDialog'],
      ['registerTemplate', 'web.ListCogMenu'],
    ]);
    expect(target.calls.every((call) => call.url === 'web/list.xml')).toBe(true);
    expect(target.calls.map((call) => call.xml)).toEqual([
      dialog.outerHTML,
      header.outerHTML,
      actionDialog.outerHTML,
      cogMenu.outerHTML,
    ]);
    expect([...registered]).toEqual(['web/list.xml']);
  });

  test('routes only explicit extensions to registerTemplateExtension, named or unnamed', () => {
    const namedExt = node(
      {
        't-name': 'web.Custom.Extension',
        't-inherit': 'web.Dialog',
        't-inherit-mode': 'extension',
      },
      '<t t-name="web.Custom.Extension" t-inherit="web.Dialog" t-inherit-mode="extension">...</t>',
    );
    const unnamedExt = node(
      { 't-inherit': 'web.Dialog', 't-inherit-mode': 'extension' },
      '<t t-inherit="web.Dialog" t-inherit-mode="extension">...</t>',
    );
    const target = sink();

    registerTemplateFile(doc(namedExt, unnamedExt), 'web/ext.xml', target, new Set());

    expect(target.calls).toEqual([
      {
        method: 'registerTemplateExtension',
        first: 'web.Dialog',
        url: 'web/ext.xml',
        xml: namedExt.outerHTML,
      },
      {
        method: 'registerTemplateExtension',
        first: 'web.Dialog',
        url: 'web/ext.xml',
        xml: unnamedExt.outerHTML,
      },
    ]);
  });

  test('uses only direct wrapper children, ignoring nested local t-name content', () => {
    const outer = node(
      { 't-name': 'web.Outer' },
      '<t t-name="web.Outer"><t t-name="web.Local" t-inherit="web.Parent">...</t></t>',
    );
    const target = sink();

    registerTemplateFile(doc(outer), 'web/nested.xml', target, new Set());

    expect(target.calls).toEqual([
      {
        method: 'registerTemplate',
        first: 'web.Outer',
        url: 'web/nested.xml',
        xml: outer.outerHTML,
      },
    ]);
  });

  test('keeps source order across files and registers each path once', () => {
    const registered = new Set<string>();
    const target = sink();
    const a = node({ 't-name': 'web.A' });
    const b = node({ 't-name': 'web.B' });
    const c = node({ 't-name': 'web.C' });

    registerTemplateFile(doc(a), 'web/a.xml', target, registered);
    registerTemplateFile(doc(b), 'web/b.xml', target, registered);
    registerTemplateFile(doc(node({ 't-name': 'web.Duplicate' })), 'web/a.xml', target, registered);
    registerTemplateFile(doc(c), 'web/c.xml', target, registered);

    expect(target.calls.map((call) => [call.method, call.first, call.url])).toEqual([
      ['registerTemplate', 'web.A', 'web/a.xml'],
      ['registerTemplate', 'web.B', 'web/b.xml'],
      ['registerTemplate', 'web.C', 'web/c.xml'],
    ]);
  });

  test('rejects invalid inherit mode without mutating the parent through earlier blocks', () => {
    const target = sink();
    const registered = new Set<string>();

    expect(() =>
      registerTemplateFile(
        doc(
          node({ 't-name': 'web.Plain' }),
          node({ 't-name': 'web.Bad', 't-inherit': 'web.Dialog', 't-inherit-mode': 'overwrite' }),
        ),
        'web/bad-mode.xml',
        target,
        registered,
      ),
    ).toThrow('web/bad-mode.xml');
    expect(target.calls).toEqual([]);
    expect(registered.size).toBe(0);
  });

  test('rejects a missing primary name on inherited and plain template blocks', () => {
    const inherited = sink();
    expect(() =>
      registerTemplateFile(
        doc(node({ 't-inherit': 'web.Dialog' })),
        'web/no-name.xml',
        inherited,
        new Set(),
      ),
    ).toThrow('web/no-name.xml');
    expect(inherited.calls).toEqual([]);

    const explicitPrimary = sink();
    expect(() =>
      registerTemplateFile(
        doc(node({ 't-inherit': 'web.Dialog', 't-inherit-mode': 'primary' })),
        'web/no-primary-name.xml',
        explicitPrimary,
        new Set(),
      ),
    ).toThrow('web/no-primary-name.xml');
    expect(explicitPrimary.calls).toEqual([]);

    const plain = sink();
    expect(() =>
      registerTemplateFile(
        doc(node({ 't-inherit-mode': 'primary' })),
        'web/no-plain-name.xml',
        plain,
        new Set(),
      ),
    ).toThrow('web/no-plain-name.xml');
    expect(plain.calls).toEqual([]);
  });

  test('treats empty t-inherit as no inheritance, like AssetsBundle.xml', () => {
    const target = sink();
    registerTemplateFile(
      doc(node({ 't-name': 'web.EmptyInherit', 't-inherit': '' })),
      'web/empty-inherit.xml',
      target,
      new Set(),
    );
    expect(target.calls.map((call) => call.method)).toEqual(['registerTemplate']);
  });
});
