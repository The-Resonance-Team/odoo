import { describe, expect, test } from 'bun:test';

import { checkRequired, writeData } from './web.writes.values';
import {
  describeX2ManyCommand,
  isNoOpX2ManyCommands,
  parseX2ManyCommand,
  parseX2ManyCommands,
} from './web.x2many';

import type { FieldMap } from './web.fields';
import type { ModelDescriptor } from './web.models';
import type { ModelWrites } from './web.writes';

const fields: FieldMap = {
  id: { type: 'integer', string: 'ID' },
  name: { type: 'char', string: 'Name', required: true },
  line_ids: { type: 'one2many', string: 'Lines', relation: 'test.line' },
  tag_ids: { type: 'many2many', string: 'Tags', relation: 'test.tag' },
};

const descriptor: ModelDescriptor = {
  model: 'test.item',
  order: 'id',
  fields,
  async load() {
    return new Map();
  },
};

const writes: ModelWrites = {
  prismaModel: 'item',
  columns: { name: 'name' },
  many2one: {},
  defaults: {},
};

describe('parseX2ManyCommand', () => {
  test('(0, 0, values) CREATE', () => {
    expect(parseX2ManyCommand([0, 0, { name: 'A' }], 'test.item.line_ids')).toEqual({
      type: 'create',
      values: { name: 'A' },
    });
  });

  test('(1, id, values) UPDATE', () => {
    expect(parseX2ManyCommand([1, 7, { name: 'B' }], 'test.item.line_ids')).toEqual({
      type: 'update',
      id: 7,
      values: { name: 'B' },
    });
  });

  test('(2, id, 0) DELETE', () => {
    expect(parseX2ManyCommand([2, 7, 0], 'test.item.line_ids')).toEqual({
      type: 'delete',
      id: 7,
    });
  });

  test('(3, id, 0) UNLINK', () => {
    expect(parseX2ManyCommand([3, 7, 0], 'test.item.line_ids')).toEqual({
      type: 'unlink',
      id: 7,
    });
  });

  test('(4, id, 0) LINK', () => {
    expect(parseX2ManyCommand([4, 7, 0], 'test.item.line_ids')).toEqual({
      type: 'link',
      id: 7,
    });
  });

  test('(5, 0, 0) CLEAR', () => {
    expect(parseX2ManyCommand([5, 0, 0], 'test.item.line_ids')).toEqual({ type: 'clear' });
  });

  test('(6, 0, ids) SET', () => {
    expect(parseX2ManyCommand([6, 0, [1, 2, 3]], 'test.item.line_ids')).toEqual({
      type: 'set',
      ids: [1, 2, 3],
    });
  });

  test('(6, 0, []) SET empty is parsed', () => {
    expect(parseX2ManyCommand([6, 0, []], 'test.item.line_ids')).toEqual({
      type: 'set',
      ids: [],
    });
  });

  test('rejects non-tuple command', () => {
    expect(() => parseX2ManyCommand({ bad: true }, 'f')).toThrow(
      'must be a [command, id, values] tuple',
    );
  });

  test('rejects wrong tuple length', () => {
    expect(() => parseX2ManyCommand([6, 0], 'f')).toThrow('must be a [command, id, values] tuple');
  });

  test('rejects unknown opcode', () => {
    expect(() => parseX2ManyCommand([9, 0, 0], 'f')).toThrow('unknown x2many command opcode 9');
  });

  test('rejects non-integer opcode', () => {
    expect(() => parseX2ManyCommand(['6', 0, []], 'f')).toThrow('command opcode must be an integer');
  });

  test('rejects LINK/UNLINK/DELETE/UPDATE with bad id', () => {
    expect(() => parseX2ManyCommand([4, 0, 0], 'f')).toThrow('positive integer record id');
    expect(() => parseX2ManyCommand([3, -1, 0], 'f')).toThrow('positive integer record id');
    expect(() => parseX2ManyCommand([2, 1.5, 0], 'f')).toThrow('positive integer record id');
    expect(() => parseX2ManyCommand([1, 'x', {}], 'f')).toThrow('positive integer record id');
  });

  test('rejects CREATE/UPDATE without values object', () => {
    expect(() => parseX2ManyCommand([0, 0, null], 'f')).toThrow('expects a values object');
    expect(() => parseX2ManyCommand([1, 1, []], 'f')).toThrow('expects a values object');
  });

  test('rejects SET without id list', () => {
    expect(() => parseX2ManyCommand([6, 0, 'nope'], 'f')).toThrow('expects a list of ids');
    expect(() => parseX2ManyCommand([6, 0, [0]], 'f')).toThrow('positive integer record id');
  });
});

describe('parseX2ManyCommands', () => {
  test('parses a command list', () => {
    expect(
      parseX2ManyCommands(
        [
          [5, 0, 0],
          [4, 1, 0],
          [6, 0, [2, 3]],
        ],
        'f',
      ),
    ).toEqual([{ type: 'clear' }, { type: 'link', id: 1 }, { type: 'set', ids: [2, 3] }]);
  });

  test('empty list parses to empty commands', () => {
    expect(parseX2ManyCommands([], 'f')).toEqual([]);
  });

  test('rejects non-list value', () => {
    expect(() => parseX2ManyCommands({ 0: [5, 0, 0] }, 'f')).toThrow(
      'expects a list of x2many commands',
    );
  });
});

describe('isNoOpX2ManyCommands', () => {
  test('empty list is no-op', () => {
    expect(isNoOpX2ManyCommands([])).toBe(true);
  });

  test('non-empty list is not no-op', () => {
    expect(isNoOpX2ManyCommands([{ type: 'clear' }])).toBe(false);
  });
});

describe('describeX2ManyCommand', () => {
  test('formats commands for errors', () => {
    expect(describeX2ManyCommand({ type: 'clear' })).toBe('CLEAR(5)');
    expect(describeX2ManyCommand({ type: 'set', ids: [1, 2] })).toBe('SET(6,ids=[1,2])');
    expect(describeX2ManyCommand({ type: 'link', id: 9 })).toBe('LINK(4,id=9)');
    expect(describeX2ManyCommand({ type: 'unlink', id: 9 })).toBe('UNLINK(3,id=9)');
  });
});

describe('writeData x2many handling', () => {
  test('empty x2many command list is a no-op (no column data)', () => {
    expect(writeData(descriptor, writes, { name: 'A', line_ids: [] })).toEqual({ name: 'A' });
  });

  test('SET command is parsed but rejected without relation-table metadata', () => {
    expect(() => writeData(descriptor, writes, { tag_ids: [[6, 0, [1, 2]]] })).toThrow(
      'test.item.tag_ids: x2many command(s) SET(6,ids=[1,2]) are not supported yet (requires relation-table metadata)',
    );
  });

  test('CLEAR command is parsed but rejected without relation-table metadata', () => {
    expect(() => writeData(descriptor, writes, { tag_ids: [[5, 0, 0]] })).toThrow(
      'CLEAR(5)',
    );
    expect(() => writeData(descriptor, writes, { tag_ids: [[5, 0, 0]] })).toThrow(
      'requires relation-table metadata',
    );
  });

  test('LINK and UNLINK commands are parsed but rejected without relation-table metadata', () => {
    expect(() => writeData(descriptor, writes, { tag_ids: [[4, 10, 0]] })).toThrow(
      'LINK(4,id=10)',
    );
    expect(() => writeData(descriptor, writes, { tag_ids: [[3, 10, 0]] })).toThrow(
      'UNLINK(3,id=10)',
    );
  });

  test('malformed x2many command is rejected with validation error', () => {
    expect(() => writeData(descriptor, writes, { tag_ids: [[6, 0, 'bad']] })).toThrow(
      'expects a list of ids',
    );
    expect(() => writeData(descriptor, writes, { tag_ids: 'nope' })).toThrow(
      'expects a list of x2many commands',
    );
  });

  test('unknown field still rejected before x2many parsing', () => {
    expect(() => writeData(descriptor, writes, { nope: [] })).toThrow('has no field nope');
  });
});

describe('checkRequired unaffected', () => {
  test('required field still enforced', () => {
    expect(() => checkRequired(descriptor, {})).toThrow('test.item.name is required');
  });
});
