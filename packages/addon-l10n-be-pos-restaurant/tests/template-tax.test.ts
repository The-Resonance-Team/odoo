import { describe, expect, it } from 'bun:test';

import {
  bePosRestaurantAccountTax,
  createTagMapper,
  derefAccountTags,
  parseTemplateCsv,
} from '../index';
import type { TemplateRecords } from '../index';
import { addonRows, errorCode, TAX_FIELD_KINDS } from './fixtures/tax-csv';

const mapper = (tags: readonly string[]) => tags.map((tag) => Number.parseInt(tag, 10));

describe('derefAccountTags', () => {
  it('replaces string tag cells by one set command of mapped references', () => {
    const data: TemplateRecords = {
      t: {
        repartition_line_ids: [
          { command: 'create', values: { tag_ids: '03||54' } },
          { command: 'create', values: { account_id: 'a451' } },
        ],
      },
    };
    expect(derefAccountTags(data, mapper)).toEqual({
      t: {
        repartition_line_ids: [
          { command: 'create', values: { tag_ids: [{ command: 'set', values: [3, 54] }] } },
          { command: 'create', values: { account_id: 'a451' } },
        ],
      },
    });
  });

  it('does not mutate the input', () => {
    const data: TemplateRecords = {
      t: { repartition_line_ids: [{ command: 'create', values: { tag_ids: '03' } }] },
    };
    derefAccountTags(data, mapper);
    expect(data['t']?.['repartition_line_ids']).toEqual([
      { command: 'create', values: { tag_ids: '03' } },
    ]);
  });

  it('leaves non-create commands and non-string tags untouched', () => {
    const data: TemplateRecords = {
      t: {
        repartition_line_ids: [
          { command: 'set', values: [1] },
          { command: 'create', values: { tag_ids: [{ command: 'set', values: [9] }] } },
        ],
      },
    };
    expect(derefAccountTags(data, mapper)).toEqual(data);
  });

  it('covers the invoice and refund repartition fields too', () => {
    const data: TemplateRecords = {
      t: {
        invoice_repartition_line_ids: [{ command: 'create', values: { tag_ids: '1' } }],
        refund_repartition_line_ids: [{ command: 'create', values: { tag_ids: '2' } }],
      },
    };
    const out = derefAccountTags(data, mapper);
    expect(out['t']?.['invoice_repartition_line_ids']).toEqual([
      { command: 'create', values: { tag_ids: [{ command: 'set', values: [1] }] } },
    ]);
    expect(out['t']?.['refund_repartition_line_ids']).toEqual([
      { command: 'create', values: { tag_ids: [{ command: 'set', values: [2] }] } },
    ]);
  });
});

describe('createTagMapper', () => {
  const tags = [
    { id: 1, name: '03' },
    { id: 2, name: ' 54 ' },
  ];

  it('maps normalized tag names to ids', () => {
    expect(createTagMapper(tags)(['03', ' 54 '])).toEqual([1, 2]);
  });

  it('keeps duplicates and order', () => {
    expect(createTagMapper(tags)(['03', '03'])).toEqual([1, 1]);
  });

  it('collapses whitespace before the lookup', () => {
    expect(createTagMapper([{ id: 3, name: 'a b' }])(['  a   b  '])).toEqual([3]);
  });

  it('passes a module xmlid through when the module exists', () => {
    const tagMapper = createTagMapper(tags, { moduleExists: (module) => module === 'l10n_be' });
    expect(tagMapper(['l10n_be.tag_03'])).toEqual(['l10n_be.tag_03']);
  });

  it('treats a dotted name as a tag name when the module is unknown', () => {
    const tagMapper = createTagMapper([{ id: 4, name: 'l10n_x.tag_1' }], {
      moduleExists: () => false,
    });
    expect(tagMapper(['l10n_x.tag_1'])).toEqual([4]);
  });

  it('raises on a missing tag by default', () => {
    expect(errorCode(() => createTagMapper(tags)(['99']))).toBe('missing_tax_tag');
  });

  it('skips and reports a missing tag when ignoring', () => {
    const seen: string[] = [];
    const tagMapper = createTagMapper(tags, {
      ignoreMissingTags: true,
      onMissingTag: (tag) => seen.push(tag),
    });
    expect(tagMapper([' 99 ', '03'])).toEqual([1]);
    expect(seen).toEqual(['99']);
  });
});

describe('bePosRestaurantAccountTax', () => {
  const tagMapper = createTagMapper([
    { id: 103, name: '03' },
    { id: 154, name: '54' },
    { id: 149, name: '49' },
    { id: 164, name: '64' },
  ]);

  it('returns the parsed tax with tags dereferenced when no name exists', () => {
    const result = bePosRestaurantAccountTax(
      parseTemplateCsv(addonRows(), TAX_FIELD_KINDS),
      new Set(),
      tagMapper,
    );
    expect(result['tax_alcohol_luxury']?.['repartition_line_ids']).toEqual([
      {
        command: 'create',
        values: {
          repartition_type: 'base',
          document_type: 'invoice',
          tag_ids: [{ command: 'set', values: [103] }],
        },
      },
      {
        command: 'create',
        values: {
          repartition_type: 'tax',
          document_type: 'invoice',
          tag_ids: [{ command: 'set', values: [154] }],
          account_id: 'a451',
        },
      },
      {
        command: 'create',
        values: {
          repartition_type: 'base',
          document_type: 'refund',
          tag_ids: [{ command: 'set', values: [149] }],
        },
      },
      {
        command: 'create',
        values: {
          repartition_type: 'tax',
          document_type: 'refund',
          tag_ids: [{ command: 'set', values: [164] }],
          account_id: 'a451',
        },
      },
    ]);
  });

  it('filters out a tax whose name already exists', () => {
    expect(
      bePosRestaurantAccountTax(
        parseTemplateCsv(addonRows(), TAX_FIELD_KINDS),
        new Set(['21% Alcohol/Luxury']),
        tagMapper,
      ),
    ).toEqual({});
  });

  it('keeps a tax whose name is different', () => {
    const result = bePosRestaurantAccountTax(
      parseTemplateCsv(addonRows(), TAX_FIELD_KINDS),
      new Set(['21% Alcool/Luxe']),
      tagMapper,
    );
    expect(Object.keys(result)).toEqual(['tax_alcohol_luxury']);
  });

  it('dereferences tags before filtering, so a filtered tax still raises', () => {
    const data: TemplateRecords = {
      existing: {
        name: 'Existing',
        repartition_line_ids: [{ command: 'create', values: { tag_ids: 'missing' } }],
      },
      other: {
        name: 'Other',
        repartition_line_ids: [{ command: 'create', values: { tag_ids: '03' } }],
      },
    };
    expect(errorCode(() => bePosRestaurantAccountTax(data, new Set(['Existing']), tagMapper))).toBe(
      'missing_tax_tag',
    );
  });

  it('rejects a tax without a base name', () => {
    expect(
      errorCode(() => bePosRestaurantAccountTax({ t: { sequence: 1 } }, new Set(), tagMapper)),
    ).toBe('missing_tax_name');
  });
});
