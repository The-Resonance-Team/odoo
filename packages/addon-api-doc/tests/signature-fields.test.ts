import { describe, expect, test } from 'bun:test';

import {
  NO_DEFAULT,
  cleandoc,
  enhanceSignatureUsingDocstring,
  paramAsDict,
  parseSignature,
  pythonRepr,
  signatureStringify,
} from '../index';
import type { SignatureParam } from '../index';

// Odoo 20 source: addons/api_doc/controllers/api_doc.py Param.as_dict :567-586,
// Signature.stringify :523-540, stringify_annotation :485-495,
// enhance_signature_using_docstring :409-454, RST_INFO_FIELDS :456-474.

function param(overrides: Partial<SignatureParam> = {}): SignatureParam {
  return {
    name: 'a',
    kind: 'POSITIONAL_OR_KEYWORD',
    default: NO_DEFAULT,
    annotation: null,
    doc: null,
    ...overrides,
  };
}

describe('Param.as_dict', () => {
  test('omits the common kind, nulls and the empty default', () => {
    expect(paramAsDict(param())).toEqual({ name: 'a' });
  });

  test('keeps an unusual kind', () => {
    expect(paramAsDict(param({ kind: 'VAR_POSITIONAL' }))).toEqual({
      name: 'a',
      kind: 'VAR_POSITIONAL',
    });
  });

  test('keeps a JSON-serializable default, including null', () => {
    expect(paramAsDict(param({ default: null }))).toEqual({ name: 'a', default: null });
    expect(paramAsDict(param({ default: [1, 2] }))).toEqual({ name: 'a', default: [1, 2] });
  });

  test('drops a default that JSON cannot serialize', () => {
    expect(paramAsDict(param({ default: () => 1 }))).toEqual({ name: 'a' });
  });

  test('keeps annotation and doc when present', () => {
    expect(paramAsDict(param({ annotation: 'int', doc: '<p>an int</p>' }))).toEqual({
      name: 'a',
      annotation: 'int',
      doc: '<p>an int</p>',
    });
  });
});

describe('Signature.stringify', () => {
  test('annotations and defaults, Python style', () => {
    const signature = parseSignature({
      parameters: [
        { name: 'domain' },
        { name: 'offset', default: 0, annotation: 'int' },
        { name: 'limit', default: null, annotation: 'int | None' },
      ],
      returnAnnotation: 'list[int]',
    });
    expect(signatureStringify(signature)).toBe(
      '(domain, offset: int = 0, limit: int | None = None) -> list[int]',
    );
  });

  test('a default without an annotation uses a bare equals', () => {
    const signature = parseSignature({ parameters: [{ name: 'a', default: false }] });
    expect(signatureStringify(signature)).toBe('(a=False)');
  });

  test('each part can be turned off', () => {
    const signature = parseSignature({
      parameters: [{ name: 'a', default: 1, annotation: 'int' }],
      returnAnnotation: 'str',
    });
    expect(signatureStringify(signature, { annotation: false })).toBe('(a=1) -> str');
    expect(signatureStringify(signature, { default: false })).toBe('(a: int) -> str');
    expect(signatureStringify(signature, { returnAnnotation: false })).toBe('(a: int = 1)');
  });
});

describe('pythonRepr', () => {
  test('matches Python for plain values', () => {
    expect(pythonRepr(null)).toBe('None');
    expect(pythonRepr(true)).toBe('True');
    expect(pythonRepr("a'b")).toBe("'a\\'b'");
    expect(pythonRepr([1, 'x'])).toBe("[1, 'x']");
    expect(pythonRepr({ a: null })).toBe("{'a': None}");
    expect(pythonRepr(Number.NaN)).toBe('nan');
  });
});

describe('cleandoc', () => {
  test('strips the common margin and blank edges', () => {
    expect(cleandoc('\n    Hello\n      world\n    ')).toBe('Hello\n  world');
  });

  test('expands tabs with a tab stop of eight', () => {
    expect(cleandoc('\n\tHello\n\tworld\n')).toBe('Hello\nworld');
  });
});

describe('enhanceSignatureUsingDocstring field kinds', () => {
  test(':type: fills a missing annotation (Odoo 20 assigns it to a typo field)', () => {
    const signature = enhanceSignatureUsingDocstring(
      parseSignature({ parameters: [{ name: 'a' }] }),
      ':type a: int',
    );
    expect(signature.parameters.a.annotation).toBe('int');
  });

  test(':arg: and :keyword: are :param: aliases', () => {
    const signature = enhanceSignatureUsingDocstring(
      parseSignature({ parameters: [{ name: 'a' }, { name: 'b' }] }),
      ':arg a: an A\n:keyword b: a B',
    );
    expect(signature.parameters.a.doc).toBe('<p>an A</p>');
    expect(signature.parameters.b.doc).toBe('<p>a B</p>');
  });

  test(':exception: is a :raises: alias', () => {
    const signature = enhanceSignatureUsingDocstring(
      parseSignature({ parameters: [] }),
      ':exception ValueError: bad value',
    );
    expect(signature.raise).toEqual({ ValueError: '<p>bad value</p>' });
  });

  test(':return: is a :returns: alias', () => {
    const signature = enhanceSignatureUsingDocstring(
      parseSignature({ parameters: [], returnAnnotation: 'int' }),
      ':return: the answer',
    );
    expect(signature.return.doc).toBe('<p>the answer</p>');
  });

  test('an explicit annotation wins over the :param: annotation', () => {
    const signature = enhanceSignatureUsingDocstring(
      parseSignature({ parameters: [{ name: 'a', annotation: 'str' }] }),
      ':param int a: an int.',
    );
    expect(signature.parameters.a.annotation).toBe('str');
    expect(signature.parameters.a.doc).toBe('<p>an int.</p>');
  });

  test('unknown field kinds are ignored', () => {
    const signature = enhanceSignatureUsingDocstring(
      parseSignature({ parameters: [{ name: 'a' }] }),
      ':meta whatever: ignored',
    );
    expect(signature.parameters.a).toMatchObject({ annotation: null, doc: null });
    expect(signature.doc).toBe('<div class="document"></div>');
  });

  test('only the leading self/cls is stripped', () => {
    const signature = parseSignature({
      parameters: [{ name: 'a' }, { name: 'self' }],
    });
    expect(Object.keys(signature.parameters)).toEqual(['a', 'self']);
  });
});
