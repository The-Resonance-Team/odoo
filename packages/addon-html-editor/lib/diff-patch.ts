// Pure port of the HTML history patch and comparison helpers.
// Source: odoo-old/addons/html_editor/models/diff_utils.py:13-231,300-315.
// Recordsets, JSON fields and the history mixin are not ported; these
// functions take and return plain strings.

import { getGroupedOpcodes, getOpcodes } from './sequence-matcher';

export const OPERATION_SEPARATOR = '\n';
export const LINE_SEPARATOR = '<';
export const PATCH_OPERATION_LINE_AT = '@';
export const PATCH_OPERATION_CONTENT = ':';
export const PATCH_OPERATION_ADD = '+';
export const PATCH_OPERATION_REMOVE = '-';
export const PATCH_OPERATION_REPLACE = 'R';
export const PATCH_OPERATIONS = {
  insert: PATCH_OPERATION_ADD,
  delete: PATCH_OPERATION_REMOVE,
  replace: PATCH_OPERATION_REPLACE,
} as const;

export const HTML_ATTRIBUTES_TO_REMOVE = ['data-last-history-commits'];
export const HTML_TAG_ISOLATION_REGEX = /^([^>]*>)(.*)$/;
export const EMPTY_OPERATION_TAG = /<(added|removed)><\/(added|removed)>/;
export const SAME_TAG_REPLACE_FIXER = /<\/added><(?:[^/>]|(?:><))+><removed>/g;
export const UNNECESSARY_REPLACE_FIXER =
  /<added>([^<](?!<\/added>)*)<\/added><removed>([^<](?!<\/removed>)*)<\/removed>/g;

function removeHtmlAttributes(content: string, attributes: readonly string[]): string {
  for (const attribute of attributes) {
    content = content.replace(new RegExp(` ${attribute}="[^"]*"`, 'g'), '');
  }
  return content;
}

function parseMetadata(metadata: string): {
  operationType: string;
  startIndex: number;
  endIndex: number;
} {
  const metadataSplit = metadata.split(PATCH_OPERATION_LINE_AT);
  const operationType = metadataSplit[0];
  const linesIndexRange = (metadataSplit.length > 1 ? metadataSplit[1] : '').split(
    PATCH_OPERATION_CONTENT,
  )[0];
  const indexes = linesIndexRange.split(',');
  if (!indexes[0]) {
    throw new Error(`Invalid patch metadata: ${metadata}`);
  }
  const startIndex = Number.parseInt(indexes[0], 10);
  const endIndex = indexes.length > 1 ? Number.parseInt(indexes[1], 10) : startIndex;
  return { operationType, startIndex, endIndex };
}

/**
 * Apply a patch (multiple operations) on a content, restoring an older
 * content. Patch format: `<op>@<start>[,<end>][:<line><line>...]`.
 */
export function applyPatch(initialContent: string, patch: string): string {
  if (!patch) {
    return initialContent;
  }
  initialContent = removeHtmlAttributes(
    initialContent.replace(/\n/g, ''),
    HTML_ATTRIBUTES_TO_REMOVE,
  );
  const content = initialContent.split(LINE_SEPARATOR);
  const patchOperations = patch.split(OPERATION_SEPARATOR);
  patchOperations.reverse();

  for (const operation of patchOperations) {
    const [metadata, ...patchContentLine] = operation.split(LINE_SEPARATOR);
    const { operationType, startIndex, endIndex } = parseMetadata(metadata);
    patchContentLine.reverse();

    if (endIndex > startIndex) {
      for (let index = endIndex; index > startIndex; index -= 1) {
        if (operationType === PATCH_OPERATION_REMOVE || operationType === PATCH_OPERATION_REPLACE) {
          content.splice(index, 1);
        }
      }
    }
    if (operationType === PATCH_OPERATION_ADD || operationType === PATCH_OPERATION_REPLACE) {
      for (const line of patchContentLine) {
        content.splice(startIndex + 1, 0, line);
      }
    }
    if (operationType === PATCH_OPERATION_REMOVE || operationType === PATCH_OPERATION_REPLACE) {
      content.splice(startIndex, 1);
    }
  }
  return content.join(LINE_SEPARATOR);
}

/**
 * Compare a content to an older content and generate a comparison HTML
 * between both, flagging additions and removals.
 */
export function generateComparison(newContent: string, oldContent: string): string {
  newContent = removeHtmlAttributes(newContent, HTML_ATTRIBUTES_TO_REMOVE);
  oldContent = removeHtmlAttributes(oldContent, HTML_ATTRIBUTES_TO_REMOVE);
  if (newContent === oldContent) {
    return newContent;
  }
  const patch = generatePatch(newContent, oldContent);
  const comparison = newContent.split(LINE_SEPARATOR);
  const patchOperations = patch.split(OPERATION_SEPARATOR);
  patchOperations.reverse();

  for (const operation of patchOperations) {
    const [metadata, ...patchContentLine] = operation.split(LINE_SEPARATOR);
    const { operationType, startIndex, endIndex } = parseMetadata(metadata);

    if (operationType === PATCH_OPERATION_REPLACE) {
      patchContentLine.forEach((line, i) => {
        const currentIndex = startIndex + i;
        if (currentIndex > endIndex) {
          return;
        }
        const currentLine = comparison[currentIndex];
        const currentLineTag = currentLine.split('>')[0];
        const lineTag = line.split('>')[0];
        if (
          currentLine.endsWith('>') &&
          (currentLineTag === lineTag || currentLineTag.split(' ')[0] === lineTag.split(' ')[0])
        ) {
          comparison[currentIndex] = 'delete_me>';
        }
      });
    }

    patchContentLine.reverse();

    for (let index = endIndex; index >= startIndex; index -= 1) {
      if (operationType === PATCH_OPERATION_REMOVE || operationType === PATCH_OPERATION_REPLACE) {
        const deletionFlaggedComparison = comparison[index].replace(
          HTML_TAG_ISOLATION_REGEX,
          '$1<removed>$2</removed>',
        );
        if (!EMPTY_OPERATION_TAG.test(deletionFlaggedComparison)) {
          comparison[index] = deletionFlaggedComparison;
        }
      }
    }

    if (operationType === PATCH_OPERATION_ADD) {
      for (const line of patchContentLine) {
        const additionFlaggedLine = line.replace(HTML_TAG_ISOLATION_REGEX, '$1<added>$2</added>');
        comparison.splice(
          startIndex + 1,
          0,
          EMPTY_OPERATION_TAG.test(additionFlaggedLine) ? line : additionFlaggedLine,
        );
      }
    }

    if (operationType === PATCH_OPERATION_REPLACE) {
      for (const line of patchContentLine) {
        const additionFlaggedLine = line.replace(HTML_TAG_ISOLATION_REGEX, '$1<added>$2</added>');
        if (!EMPTY_OPERATION_TAG.test(additionFlaggedLine)) {
          comparison.splice(startIndex, 0, additionFlaggedLine);
        } else if (
          line.split('>')[0] !== comparison[startIndex].split('>')[0] ||
          line.startsWith('/')
        ) {
          comparison.splice(startIndex, 0, line);
        }
      }
    }
  }

  let finalComparison = comparison.join(LINE_SEPARATOR);
  finalComparison = finalComparison.replace(SAME_TAG_REPLACE_FIXER, '</added><removed>');
  finalComparison = finalComparison.replace(/<delete_me>/g, '');
  const unnecessaryReplaceMatches = [...finalComparison.matchAll(UNNECESSARY_REPLACE_FIXER)];
  for (const match of unnecessaryReplaceMatches) {
    if (match[1] === match[2]) {
      finalComparison = finalComparison.split(match[0]).join(match[1]);
    }
  }
  return finalComparison;
}

function formatLineIndex(start: number, end: number): string {
  const length = end - start;
  if (!length) {
    start -= 1;
  }
  if (length <= 1) {
    return `${PATCH_OPERATION_LINE_AT}${start}`;
  }
  return `${PATCH_OPERATION_LINE_AT}${start},${start + length - 1}`;
}

function* patchGenerator(newContent: string, oldContent: string): Generator<string> {
  newContent = newContent.replace(/\n/g, '');
  oldContent = oldContent.replace(/\n/g, '');
  const newLines = newContent.split(LINE_SEPARATOR);
  const oldLines = oldContent.split(LINE_SEPARATOR);
  const codes = getOpcodes(newLines, oldLines);
  for (const group of getGroupedOpcodes(codes, 0)) {
    const patchContentLine: string[] = [];
    const first = group[0];
    const last = group[group.length - 1];
    let patchOperation = formatLineIndex(first[1], last[2]);
    if (group.some(([tag]) => tag === 'replace' || tag === 'delete')) {
      for (const [tag] of group) {
        if (tag === 'delete') {
          patchOperation = PATCH_OPERATIONS[tag] + patchOperation;
        }
      }
    }
    if (group.some(([tag]) => tag === 'replace' || tag === 'insert')) {
      for (const [tag, , , j1, j2] of group) {
        if (tag === 'replace' || tag === 'insert') {
          patchOperation = PATCH_OPERATIONS[tag] + patchOperation;
          patchContentLine.push(...oldLines.slice(j1, j2));
        }
      }
    }
    if (patchContentLine.length) {
      yield (
        patchOperation +
          PATCH_OPERATION_CONTENT +
          LINE_SEPARATOR +
          patchContentLine.join(LINE_SEPARATOR)
      );
    } else {
      yield patchOperation;
    }
  }
}

/** Generate a patch (multiple operations) between two contents. */
export function generatePatch(newContent: string, oldContent: string): string {
  newContent = removeHtmlAttributes(newContent, HTML_ATTRIBUTES_TO_REMOVE);
  oldContent = removeHtmlAttributes(oldContent, HTML_ATTRIBUTES_TO_REMOVE);
  return [...patchGenerator(newContent, oldContent)].join(OPERATION_SEPARATOR);
}
