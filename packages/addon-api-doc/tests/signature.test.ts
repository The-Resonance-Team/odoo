import { describe, expect, test } from 'bun:test';

import type { MethodSignatureInput, SignatureDictionary } from '../index';
import { parseSignature, signatureAsDict } from '../index';

// Odoo 20 source: addons/api_doc/controllers/api_doc.py parse_signature :368-407,
// enhance_signature_using_docstring :409-454, Signature/Param/Return :497-605.
// Odoo test: addons/api_doc/tests/test_doc.py TestDoc.test_parse_signature and
// addons/api_doc/tests/dummy_methods.py. The expected dictionaries below are
// copied from DummyMethods.<method>.expected.

function doc(...lines: string[]): string {
  return lines.join('\n');
}

interface DummyCase {
  name: string;
  input: MethodSignatureInput;
  expected: SignatureDictionary;
}

const DUMMY_METHODS: DummyCase[] = [
  {
    name: 'one_arg',
    input: {
      parameters: [{ name: 'a', annotation: 'int' }],
      returnAnnotation: 'int',
      docstring: [
        'A simple dummy identity function.',
        '',
        ':param int a: an int.',
        ':returns: an int.',
        ':rtype: int',
      ].join('\n'),
    },
    expected: {
      signature: '(a) -> int',
      parameters: { a: { annotation: 'int', doc: '<p>an int.</p>' } },
      return: { annotation: 'int', doc: '<p>an int.</p>' },
      doc: doc('<div class="document">', '<p>A simple dummy identity function.</p>', '</div>'),
    },
  },
  {
    name: 'multiple_args_and_error',
    input: {
      parameters: [
        { name: 'a', annotation: 'int' },
        { name: 'b', annotation: 'list[int]' },
        { name: 'c', annotation: 'dict[str, list[str]]' },
      ],
      returnAnnotation: 'int',
      docstring: [
        'Another dummy function.',
        '',
        ':param int a: an int.',
        ':param list[int] b: a list of int.',
        ':param dict[str, list[str]] c: a dict of lists.',
        ':raises ValueError: raise an error if ``a`` is greater than ``len(b)``.',
        ':returns: returns the element of ``b`` at index ``a``.',
        ':rtype: int',
      ].join('\n'),
    },
    expected: {
      signature: '(a, b, c) -> int',
      parameters: {
        a: { annotation: 'int', doc: '<p>an int.</p>' },
        b: { annotation: 'list[int]', doc: '<p>a list of int.</p>' },
        c: { annotation: 'dict[str, list[str]]', doc: '<p>a dict of lists.</p>' },
      },
      raise: {
        ValueError:
          '<p>raise an error if <tt class="docutils literal">a</tt> is greater than <tt class="docutils literal">len(b)</tt>.</p>',
      },
      return: {
        annotation: 'int',
        doc: '<p>returns the element of <tt class="docutils literal">b</tt> at index <tt class="docutils literal">a</tt>.</p>',
      },
      doc: doc('<div class="document">', '<p>Another dummy function.</p>', '</div>'),
    },
  },
  {
    name: 'docstring_but_no_hints',
    input: {
      parameters: [{ name: 'a' }, { name: 'b' }],
      docstring: ':param a: an A\n:param b: a B',
    },
    expected: {
      signature: '(a, b)',
      parameters: { a: { doc: '<p>an A</p>' }, b: { doc: '<p>a B</p>' } },
      doc: '<div class="document"></div>',
    },
  },
  {
    name: 'no_docstring_but_hints',
    input: {
      parameters: [{ name: 'a', annotation: 'int' }],
      returnAnnotation: 'int',
    },
    expected: {
      signature: '(a) -> int',
      parameters: { a: { annotation: 'int' } },
      return: { annotation: 'int' },
    },
  },
  {
    name: 'self_method',
    input: {
      parameters: [{ name: 'self' }, { name: 'a' }],
      docstring: ':param self:\n:param a: an A',
    },
    expected: {
      signature: '(a)',
      parameters: { a: { doc: '<p>an A</p>' } },
      doc: '<div class="document"></div>',
    },
  },
  {
    name: 'returns_base_model',
    input: {
      parameters: [],
      returnAnnotation: 'models.BaseModel',
      docstring: ':rtype: BaseModel',
    },
    expected: {
      signature: '() -> list[int]',
      parameters: {},
      return: { annotation: 'list[int]' },
      doc: '<div class="document"></div>',
    },
  },
  {
    name: 'returns_model',
    input: {
      parameters: [],
      returnAnnotation: 'Model',
      docstring: ':rtype: Model',
    },
    expected: {
      signature: '() -> list[int]',
      parameters: {},
      return: { annotation: 'list[int]' },
      doc: '<div class="document"></div>',
    },
  },
  {
    name: 'returns_self',
    input: {
      parameters: [],
      returnAnnotation: 'Self',
      docstring: ':rtype: Self',
    },
    expected: {
      signature: '() -> list[int]',
      parameters: {},
      return: { annotation: 'list[int]' },
      doc: '<div class="document"></div>',
    },
  },
  {
    name: 'api_model_decorator',
    input: { parameters: [], apiModel: true },
    expected: { api: ['model'], parameters: {}, signature: '()' },
  },
  {
    name: 'api_readonly_decorator',
    input: { parameters: [], apiReadonly: true },
    expected: { api: ['readonly'], parameters: {}, signature: '()' },
  },
  {
    name: 'multiple_decorators',
    input: { parameters: [], apiModel: true, apiReadonly: true },
    expected: { signature: '()', parameters: {}, api: ['model', 'readonly'] },
  },
  {
    name: 'bulletpoints',
    input: {
      parameters: [],
      docstring: 'Some bulletpoints:\n\n* beep\n* boop\n\na bit more text',
    },
    expected: {
      signature: '()',
      parameters: {},
      doc: doc(
        '<div class="document">',
        '<p>Some bulletpoints:</p>',
        '<ul class="simple">',
        '<li>beep</li>',
        '<li>boop</li>',
        '</ul>',
        '<p>a bit more text</p>',
        '</div>',
      ),
    },
  },
];

/** Odoo's clean_doc: drop the newlines from the rendered documentation. */
function normalize(dict: SignatureDictionary): SignatureDictionary {
  if (dict.doc === undefined) {
    return dict;
  }
  return { ...dict, doc: dict.doc.replaceAll('\n', '').trim() };
}

describe('parseSignature (Odoo DummyMethods expectations)', () => {
  for (const dummy of DUMMY_METHODS) {
    test(dummy.name, () => {
      expect(normalize(signatureAsDict(parseSignature(dummy.input)))).toEqual(
        normalize(dummy.expected),
      );
    });
  }
});
