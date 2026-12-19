import { describe, expect, test } from 'bun:test';

import {
  checkResourceValues,
  fileExtension,
  resetResourceValues,
  resourceDownloadUrl,
  resourceName,
} from '../index';

// Odoo 20 source: website_slides/models/slide_slide_resource.py:25-73.
// Odoo cases: tests/test_slide_resource.py.

describe('resetResourceValues (:35-43)', () => {
  test('a file has no link, a url has no data', () => {
    expect(resetResourceValues({ resourceType: 'file', data: '1111', link: 'x' })).toEqual({
      data: '1111',
      link: null,
    });
    expect(resetResourceValues({ resourceType: 'url', data: '1111', link: 'https://x' })).toEqual({
      data: null,
      link: 'https://x',
    });
  });
});

describe('resourceName (:45-55)', () => {
  test('a custom name is kept', () => {
    expect(
      resourceName({
        name: 'Custom',
        resourceType: 'file',
        data: '1',
        fileName: 'a.png',
        link: null,
      }),
    ).toBe('Custom');
  });

  test('an unnamed file takes its file name when it has content', () => {
    expect(
      resourceName({
        name: null,
        resourceType: 'file',
        data: '1111',
        fileName: 'test.png',
        link: null,
      }),
    ).toBe('test.png');
  });

  test('an unnamed file without content stays Resource', () => {
    expect(
      resourceName({
        name: 'Resource',
        resourceType: 'file',
        data: null,
        fileName: null,
        link: null,
      }),
    ).toBe('Resource');
  });

  test('an unnamed url takes its link', () => {
    expect(
      resourceName({
        name: '',
        resourceType: 'url',
        data: null,
        fileName: null,
        link: 'https://x',
      }),
    ).toBe('https://x');
  });
});

describe('fileExtension (odoo/tools/mimetypes.py:346-366)', () => {
  test('short extensions are lowercased', () => {
    expect(fileExtension('test.png')).toBe('.png');
    expect(fileExtension('test.PNG')).toBe('.png');
    expect(fileExtension('a.b.c')).toBe('.c');
    expect(fileExtension('test.xlsx')).toBe('.xlsx');
  });

  test('missing or invalid extensions are empty', () => {
    expect(fileExtension('noext')).toBe('');
    expect(fileExtension('.hidden')).toBe('');
    expect(fileExtension('Mr. Doe')).toBe('');
    expect(fileExtension(null)).toBe('');
  });

  test('a long unknown extension is a documented gap and stays empty', () => {
    expect(fileExtension('test.unknown_long_ext')).toBe('');
  });
});

describe('resourceDownloadUrl (:57-68)', () => {
  const name = 'Test Resource with special character éè!?&"';

  test('the extension of the file name is appended when missing', () => {
    expect(resourceDownloadUrl({ id: 7n, name, fileName: 'test.xlsx' })).toBe(
      '/web/content/slide.slide.resource/7/data?download=true&filename=Test+Resource+with+special+character+%C3%A9%C3%A8%21%3F%26%22.xlsx',
    );
  });

  test('an already suffixed name is not suffixed twice', () => {
    expect(resourceDownloadUrl({ id: 7n, name: `${name}.xlsx`, fileName: 'test.xlsx' })).toBe(
      `/web/content/slide.slide.resource/7/data?download=true&filename=Test+Resource+with+special+character+%C3%A9%C3%A8%21%3F%26%22.xlsx`,
    );
  });

  test('no extension means the plain name, no name means no URL', () => {
    expect(resourceDownloadUrl({ id: 7n, name: 'foo', fileName: 'test.unknown_long_ext' })).toBe(
      '/web/content/slide.slide.resource/7/data?download=true&filename=foo',
    );
    expect(resourceDownloadUrl({ id: 7n, name: null, fileName: 'test.png' })).toBeNull();
  });
});

describe('checkResourceValues (:25-27,70-73)', () => {
  test('a url resource needs a link', () => {
    expect(checkResourceValues({ name: 'x', resourceType: 'url', link: null, data: null })).toEqual(
      [
        {
          constraint: 'slide.slide.resource._check_url',
          message: 'A resource of type url must contain a link.',
        },
      ],
    );
  });

  test('a file resource cannot have a link', () => {
    expect(
      checkResourceValues({ name: 'x', resourceType: 'file', link: '1111', data: null }),
    ).toEqual([
      {
        constraint: 'slide.slide.resource._check_file_type',
        message: 'A resource of type file cannot contain a link.',
      },
    ]);
  });

  test('a non-file resource cannot have binary data', () => {
    expect(
      checkResourceValues({
        name: 'Test Link',
        resourceType: 'url',
        link: 'https://x',
        data: '1111',
      }),
    ).toEqual([
      {
        constraint: 'slide.slide.resource._check_link_type',
        message: 'Resource Test Link is a link and should not contain a data file',
      },
    ]);
  });

  test('valid resources have no error', () => {
    expect(
      checkResourceValues({ name: 'x', resourceType: 'url', link: 'https://x', data: null }),
    ).toEqual([]);
    expect(
      checkResourceValues({ name: 'x', resourceType: 'file', link: null, data: '1111' }),
    ).toEqual([]);
  });
});
