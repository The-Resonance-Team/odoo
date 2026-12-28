import { describe, expect, test } from 'bun:test';

import {
  ensureRoot,
  expandImports,
  namespaceReferences,
  parseBlueprintXml,
  parseXmlRoot,
  type XmlNode,
} from '../index';

describe('ensureRoot', () => {
  test('wraps non-data root', () => {
    expect(ensureRoot('<create model="res.partner"/>')).toBe(
      '<data><create model="res.partner"/></data>',
    );
  });

  test('keeps existing data root', () => {
    const xml = '<data><create model="res.partner"/></data>';
    expect(ensureRoot(xml)).toBe(xml);
  });

  test('wraps multiple roots', () => {
    const xml = '<create model="a"/><create model="b"/>';
    expect(ensureRoot(xml)).toBe('<data><create model="a"/><create model="b"/></data>');
  });

  test('empty becomes empty data root', () => {
    expect(ensureRoot('')).toBe('<data/>');
    expect(ensureRoot('   ')).toBe('<data/>');
  });
});

describe('parseBlueprintXml', () => {
  test('parses create/write/function blocks and target attrs', () => {
    const xml = `<data>
      <create model="res.partner" id="partners" count="10" scale="false" parallel="true">
        <field name="name" generator="textual.char" length="8" />
        <value name="label" eval="'x'" />
      </create>
      <write model="res.partner" ref="partners" domain="[('active','=',True)]" batched="1">
        <field name="active" generator="scalar.boolean" />
      </write>
      <function model="res.partner" ref="partners" name="action_test" context="{'active_test': False}">
        <arg name="0" generator="scalar.integer" start="1" end="2" />
        <arg generator="scalar.integer" start="1" end="2" />
      </function>
    </data>`;

    const blocks = parseBlueprintXml(xml);
    expect(blocks).toHaveLength(3);

    expect(blocks[0]).toMatchObject({
      operation: 'create',
      model: 'res.partner',
      id: 'partners',
      count: 10,
      scale: false,
      parallel: true,
    });
    expect(blocks[0].fields.name.generator).toBe('textual.char');
    expect(blocks[0].fields.name.length).toBe('8');
    expect(blocks[0].values.label.eval).toBe("'x'");

    expect(blocks[1]).toMatchObject({
      operation: 'write',
      model: 'res.partner',
      ref: 'partners',
      domain: "[('active','=',True)]",
      batched: true,
    });

    expect(blocks[2]).toMatchObject({
      operation: 'function',
      model: 'res.partner',
      ref: 'partners',
      name: 'action_test',
    });
    expect(blocks[2].context).toEqual({ active_test: false });
    // first arg explicit "0", second auto-indexed to "1"
    expect(blocks[2].args?.['0'].generator).toBe('scalar.integer');
    expect(blocks[2].args?.['1'].generator).toBe('scalar.integer');
  });

  test('rejects invalid block/target shapes like Odoo', () => {
    expect(() => parseBlueprintXml('<data><nope model="x"/></data>')).toThrow(
      'Unsupported populate operation',
    );
    expect(() => parseBlueprintXml('<data><create/></data>')).toThrow("Missing required 'model'");
    expect(() => parseBlueprintXml('<data><create model="m" ref="x"/></data>')).toThrow(
      "cannot define a 'ref'",
    );
    expect(() => parseBlueprintXml('<data><write model="m" id="x"/></data>')).toThrow(
      "cannot define an 'id'",
    );
    expect(() => parseBlueprintXml('<data><function model="m" id="x"/></data>')).toThrow(
      "cannot define an 'id'",
    );

    expect(() =>
      parseBlueprintXml('<data><create model="m"><field generator="x"/></create></data>'),
    ).toThrow("Missing required 'name'");
    expect(() =>
      parseBlueprintXml(
        '<data><create model="m"><field name="a"/><field name="a"/></create></data>',
      ),
    ).toThrow("Duplicate <field> name 'a'");
  });
});

describe('import/namespace helpers', () => {
  test('expandImports inlines resolved fragment children', () => {
    const def: XmlNode = {
      tag: 'data',
      attrs: {},
      text: '',
      children: [
        { tag: 'import', attrs: { ref: 'x' }, text: '', children: [] },
        { tag: 'create', attrs: { model: 'm' }, text: '', children: [] },
      ],
    };
    const resolved = expandImports(def, () => ({
      tag: 'data',
      attrs: {},
      text: '',
      children: [{ tag: 'create', attrs: { model: 'imported', id: 'r' }, text: '', children: [] }],
    }));
    expect(resolved.children.map((c) => c.tag)).toEqual(['create', 'create']);
    expect(resolved.children[0].attrs.model).toBe('imported');
  });

  test('expandImports rejects nested imports', () => {
    const def: XmlNode = {
      tag: 'data',
      attrs: {},
      text: '',
      children: [
        {
          tag: 'create',
          attrs: { model: 'm' },
          text: '',
          children: [{ tag: 'import', attrs: { ref: 'x' }, text: '', children: [] }],
        },
      ],
    };
    expect(() => expandImports(def, (n) => n)).toThrow('direct child of <data>');
  });

  test('namespaceReferences prefixes declared ids and matching refs', () => {
    const root = parseXmlRoot(
      '<data><create model="m" id="projects"><field name="x"/></create><write model="n" ref="projects.task_ids"><field name="y" ref="projects"/></write></data>',
    );
    const namespaced = namespaceReferences(root, 'ns');
    expect(namespaced.children[0].attrs.id).toBe('ns/projects');
    expect(namespaced.children[1].attrs.ref).toBe('ns/projects.task_ids');
    // field ref also rewritten when it matches a declared id
    expect(namespaced.children[1].children[0].attrs.ref).toBe('ns/projects');
  });
});
