import { describe, expect, test } from 'bun:test';
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const schemaUrl = new URL('../prisma/', import.meta.url);

function modelFiles(directory: URL, prefix = ''): string[] {
  return readdirSync(directory, { withFileTypes: true })
    .flatMap((entry) => {
      const path = new URL(`${entry.name}${entry.isDirectory() ? '/' : ''}`, directory);
      const name = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) return modelFiles(path, name);
      return entry.name.endsWith('.prisma') ? [name] : [];
    })
    .sort();
}

const files = modelFiles(schemaUrl);
const builtInScalars = new Set([
  'String',
  'Boolean',
  'Int',
  'BigInt',
  'Float',
  'Decimal',
  'DateTime',
  'Bytes',
  'Json',
  'Unsupported',
]);

function maskNonCode(source: string) {
  let result = '';
  let mode: 'code' | 'line-comment' | 'block-comment' | 'string' = 'code';
  let quote = '';
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index] ?? '';
    const next = source[index + 1] ?? '';
    if (mode === 'line-comment') {
      result += char === '\n' ? '\n' : ' ';
      if (char === '\n') mode = 'code';
      continue;
    }
    if (mode === 'block-comment') {
      if (char === '*' && next === '/') {
        result += '  ';
        index += 1;
        mode = 'code';
      } else {
        result += char === '\n' ? '\n' : ' ';
      }
      continue;
    }
    if (mode === 'string') {
      if (char === '\\') {
        result += ' ';
        if (next) {
          result += next === '\n' ? '\n' : ' ';
          index += 1;
        }
      } else {
        result += char === quote || char === '\n' ? char : ' ';
        if (char === quote) mode = 'code';
      }
      continue;
    }
    if (char === '/' && next === '/') {
      result += '  ';
      index += 1;
      mode = 'line-comment';
    } else if (char === '/' && next === '*') {
      result += '  ';
      index += 1;
      mode = 'block-comment';
    } else if (char === '"') {
      result += char;
      quote = char;
      mode = 'string';
    } else {
      result += char;
    }
  }
  if (mode === 'block-comment' || mode === 'string') {
    throw new Error('Unterminated Prisma comment or string');
  }
  return result;
}

function schemaTypes(sources: string[]) {
  const types = new Set<string>();
  for (const source of sources) {
    for (const match of maskNonCode(source).matchAll(/^\s*(?:enum|type)\s+(\w+)\s*\{/gm)) {
      if (match[1]) types.add(match[1]);
    }
  }
  return types;
}

function scalarFields(source: string, types = schemaTypes([source])) {
  const fields: Array<{
    line: number;
    model: string;
    name: string;
    text: string;
  }> = [];
  const lines = source.split('\n');
  const codeLines = maskNonCode(source).split('\n');
  let model = '';
  let depth = 0;
  lines.forEach((text, index) => {
    const code = codeLines[index] ?? '';
    const trimmed = code.trim();
    if (trimmed.startsWith('model ')) {
      const modelMatch = /^model\s+(\w+)\s*\{/.exec(trimmed);
      if (modelMatch) model = modelMatch[1] ?? '';
    }
    const closes = (trimmed.match(/\}/g) ?? []).length;
    const opens = (trimmed.match(/\{/g) ?? []).length;
    depth += opens - closes;
    if (model && depth === 1) {
      const field = /^\s+(\w+)\s+(\w+)(\[\])?\??\s*(.*)$/.exec(text);
      if (field) {
        const type = field[2] ?? '';
        if (builtInScalars.has(type) || types.has(type)) {
          fields.push({ line: index + 1, model, name: field[1] ?? '', text });
        }
      }
    }
    if (depth === 0) model = '';
  });
  return fields;
}

function expectedColumn(name: string) {
  return name
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2')
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/([A-Za-z])(\d+)(?=[A-Z][a-z]|\d|$)/g, '$1_$2')
    .toLowerCase();
}

// The physical @map may place or omit the underscore between a letter and a digit (Odoo's
// `private_street2`, `filter_hide_0_lines`); anything else must equal the snake_case identifier.
function dropDigitUnderscore(name: string) {
  return name.replace(/([a-z])_(\d)/g, '$1$2');
}

function isAcceptedColumn(map: string | undefined, name: string) {
  const snake = map !== undefined && /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/.test(map);
  return snake && dropDigitUnderscore(map) === dropDigitUnderscore(expectedColumn(name));
}

function missingMappings(source: string, file: string, types = schemaTypes([source])) {
  return scalarFields(source, types)
    .filter((field) => /[A-Z]/.test(field.name))
    .flatMap((field) => {
      const map = /@map\("([^"]+)"\)/.exec(field.text)?.[1];
      return isAcceptedColumn(map, field.name)
        ? []
        : [`${file}:${field.line} ${field.model}.${field.name} -> ${map ?? 'missing'}`];
    });
}

describe('Prisma scalar column naming', () => {
  test('every camelCase scalar has an explicit snake_case @map', () => {
    const sources = files.map((file) => ({
      file,
      source: readFileSync(fileURLToPath(new URL(file, schemaUrl)), 'utf8'),
    }));
    const types = schemaTypes(sources.map(({ source }) => source));
    const missing = sources.flatMap(({ file, source }) => missingMappings(source, file, types));
    expect(missing).toEqual([]);
  });

  test('the guard includes the configured schema root and nested model files', () => {
    expect(files).toContain('schema.prisma');
    expect(files).toContain('models/products.prisma');
    expect(files).toContain('models/access_rules.prisma');
    expect(() => modelFiles(new URL('./missing-models/', import.meta.url))).toThrow();
  });

  test('nested model paths retain their directory separator and are scanned', () => {
    const root = mkdtempSync(join(tmpdir(), 'prisma-mapping-'));
    try {
      mkdirSync(join(root, 'foo'));
      writeFileSync(join(root, 'foo', 'bar.prisma'), 'model Nested {\n  displayName String\n}\n');
      const nestedFiles = modelFiles(new URL(`file://${root}/`));
      expect(nestedFiles).toEqual(['foo/bar.prisma']);
      expect(
        missingMappings(readFileSync(join(root, 'foo', 'bar.prisma'), 'utf8'), 'foo/bar.prisma'),
      ).toEqual(['foo/bar.prisma:2 Nested.displayName -> missing']);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('the scalar parser covers arrays, composite types, and actual enum fields', () => {
    const fields = scalarFields(`enum Status {
      draft
      posted
    }
    type Point {
      x Float
      y Float
    }
    model Example {
      plain String
      tags String[]
      matrix Decimal[] @map("matrix")
      currentStatus Status @map("current_status")
      optionalStatus Status? @map("optional_status")
      statusHistory Status[] @map("status_history")
      point Point?
      relation Other
    }`);
    expect(fields.map((field) => field.name)).toEqual([
      'plain',
      'tags',
      'matrix',
      'currentStatus',
      'optionalStatus',
      'statusHistory',
      'point',
    ]);
  });

  test('actual enum fields require snake_case mappings', () => {
    const source = `enum Status {
      draft
    }
    model Example {
      currentStatus Status
      optionalStatus Status? @map("optional_status")
      statusHistory Status[] @map("status_history")
    }`;
    expect(missingMappings(source, 'enum.prisma')).toEqual([
      'enum.prisma:5 Example.currentStatus -> missing',
    ]);
  });

  test('enum declarations are shared across schema files', () => {
    const root = mkdtempSync(join(tmpdir(), 'prisma-mapping-'));
    try {
      mkdirSync(join(root, 'models'));
      writeFileSync(join(root, 'one.prisma'), 'enum Status {\n  draft\n}\n');
      writeFileSync(
        join(root, 'models', 'two.prisma'),
        'model Example {\n  currentStatus Status\n}\n',
      );
      const rootUrl = new URL(`file://${root}/`);
      const paths = modelFiles(rootUrl);
      const sources = paths.map((file) => readFileSync(join(root, file), 'utf8'));
      const types = schemaTypes(sources);
      expect(missingMappings(sources[0] ?? '', paths[0] ?? '', types)).toEqual([
        'models/two.prisma:2 Example.currentStatus -> missing',
      ]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('braces in strings and comments do not change model depth', () => {
    const stringSource = `model Example {
  value String @default("{")
  missingMapping String
}`;
    const commentSource = `model Example {
  // }
  missingMapping String
}`;
    expect(scalarFields(stringSource).map(({ name }) => name)).toEqual(['value', 'missingMapping']);
    expect(missingMappings(stringSource, 'braces.prisma')).toEqual([
      'braces.prisma:3 Example.missingMapping -> missing',
    ]);
    expect(missingMappings(commentSource, 'braces.prisma')).toEqual([
      'braces.prisma:3 Example.missingMapping -> missing',
    ]);
  });

  test('the mapping expectation handles digits and acronyms', () => {
    expect(expectedColumn('canImage1024BeZoomed')).toBe('can_image_1024_be_zoomed');
    expect(expectedColumn('updateM2mOperation')).toBe('update_m2m_operation');
    expect(scalarFields('model Example {\n  imageIds128 String[]\n}')[0]?.name).toBe('imageIds128');
  });

  test('the physical @map may keep the Odoo digit spelling, nothing else', () => {
    const source = `model Example {
  privateStreet2 String? @map("private_street2")
  filterHide0Lines String? @map("filter_hide_0_lines")
  wrongName String? @map("other_name")
  digitMoved String? @map("digit_moved2")
}`;
    expect(missingMappings(source, 'd.prisma')).toEqual([
      'd.prisma:4 Example.wrongName -> other_name',
      'd.prisma:5 Example.digitMoved -> digit_moved2',
    ]);
  });
});
