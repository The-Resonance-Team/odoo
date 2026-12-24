import { describe, expect, test } from 'bun:test';

import {
  buildEditorCollaborationChannel,
  CONTEXT_KEYS,
  editorContext,
  parseEditorCollaborationChannel,
} from '../index';

// Ported from odoo-old/addons/html_editor/models/ir_http.py and
// ir_websocket.py (commit 67611077d3ee).

describe('editorContext', () => {
  test('exposes the Odoo context keys', () => {
    expect(CONTEXT_KEYS).toEqual(['editable', 'edit_translations', 'translatable']);
  });

  test('adds query keys missing from the context', () => {
    expect(editorContext(['editable', 'foo'], {})).toEqual({ editable: true });
  });

  test('does not override the context', () => {
    expect(editorContext(['editable'], { editable: false })).toEqual({});
  });

  test('ignores unknown query keys', () => {
    expect(editorContext(['other'], {})).toEqual({});
  });
});

describe('editor collaboration channel', () => {
  test('parses the channel tuple', () => {
    expect(
      parseEditorCollaborationChannel('editor_collaboration:res.partner:description:42'),
    ).toEqual({ modelName: 'res.partner', fieldName: 'description', resId: 42 });
  });

  test('parses the optional peer id', () => {
    expect(
      parseEditorCollaborationChannel('editor_collaboration:res.partner:description:42:abc'),
    ).toEqual({ modelName: 'res.partner', fieldName: 'description', resId: 42, peerId: 'abc' });
  });

  test('rejects anything else', () => {
    expect(parseEditorCollaborationChannel('foo')).toBeNull();
    expect(parseEditorCollaborationChannel('editor_collaboration:a:b:x')).toBeNull();
  });

  test('builds the bus channel tuple', () => {
    expect(buildEditorCollaborationChannel('db', 'res.partner', 'description', 42)).toEqual([
      'db',
      'editor_collaboration',
      'res.partner',
      'description',
      42,
    ]);
    expect(buildEditorCollaborationChannel('db', 'res.partner', 'description', 42, 'peer')).toEqual(
      ['db', 'editor_collaboration', 'res.partner', 'description', 42, 'peer'],
    );
  });
});
