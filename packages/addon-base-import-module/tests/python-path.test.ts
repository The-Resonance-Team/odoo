import { describe, expect, test } from 'bun:test';

import { basename, splitext } from '../index';

// Python posixpath semantics, as Odoo uses os.path on POSIX.
describe('splitext', () => {
  test('splits the last extension after the last slash', () => {
    expect(splitext('foo/data.xml')).toEqual(['foo/data', '.xml']);
    expect(splitext('foo/data.tar.gz')).toEqual(['foo/data.tar', '.gz']);
    expect(splitext('foo/data')).toEqual(['foo/data', '']);
  });

  test('a dotted directory is not an extension', () => {
    expect(splitext('foo.bar/data')).toEqual(['foo.bar/data', '']);
  });

  test('leading dots of a name are not an extension', () => {
    expect(splitext('foo/.xml')).toEqual(['foo/.xml', '']);
    expect(splitext('.bashrc')).toEqual(['.bashrc', '']);
    expect(splitext('foo/.bashrc.xml')).toEqual(['foo/.bashrc', '.xml']);
  });

  test('a trailing dot is an empty extension', () => {
    expect(splitext('foo.')).toEqual(['foo', '.']);
  });
});

describe('basename', () => {
  test('returns the last component', () => {
    expect(basename('/foo/static/src/js/test.js')).toBe('test.js');
    expect(basename('foo')).toBe('foo');
  });

  test('ignores trailing slashes and handles the root', () => {
    expect(basename('/foo/bar/')).toBe('bar');
    expect(basename('/')).toBe('');
  });
});
