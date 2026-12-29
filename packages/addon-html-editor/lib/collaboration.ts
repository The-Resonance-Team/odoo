// Pure port of the collaboration channel and editor context decisions.
// Sources (commit 67611077d3ee):
//   models/ir_http.py       CONTEXT_KEYS, _get_editor_context
//   models/ir_websocket.py  _build_bus_channel_list channel parsing

export const CONTEXT_KEYS = ['editable', 'edit_translations', 'translatable'];

/**
 * The context keys requested in the query string that the context does not
 * already define, set to true.
 */
export function editorContext(
  queryKeys: Iterable<string>,
  context: Record<string, unknown>,
): Record<string, true> {
  const keys = new Set(queryKeys);
  const result: Record<string, true> = {};
  for (const key of CONTEXT_KEYS) {
    if (keys.has(key) && !(key in context)) {
      result[key] = true;
    }
  }
  return result;
}

export const EDITOR_COLLABORATION_CHANNEL_REGEX =
  /^editor_collaboration:(\w+(?:\.\w+)*):(\w+):(\d+)(?::(\w+))?$/;

export interface EditorCollaborationChannel {
  modelName: string;
  fieldName: string;
  resId: number;
  peerId?: string;
}

/** Parse an \`editor_collaboration:model:field:id[:peer]\` bus channel. */
export function parseEditorCollaborationChannel(
  channel: string,
): EditorCollaborationChannel | null {
  const match = EDITOR_COLLABORATION_CHANNEL_REGEX.exec(channel);
  if (!match) {
    return null;
  }
  const parsed: EditorCollaborationChannel = {
    modelName: match[1],
    fieldName: match[2],
    resId: Number(match[3]),
  };
  if (match[4]) {
    parsed.peerId = match[4];
  }
  return parsed;
}

export type EditorChannelTuple = [
  dbName: string,
  kind: 'editor_collaboration',
  modelName: string,
  fieldName: string,
  resId: number,
  peerId?: string,
];

/** The bus channel tuple appended for an authorized collaboration channel. */
export function buildEditorCollaborationChannel(
  dbName: string,
  modelName: string,
  fieldName: string,
  resId: number,
  peerId?: string,
): EditorChannelTuple {
  const tuple: EditorChannelTuple = [dbName, 'editor_collaboration', modelName, fieldName, resId];
  if (peerId) {
    tuple.push(peerId);
  }
  return tuple;
}
