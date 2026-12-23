import { describe, expect, it } from 'bun:test';

import { parseTemplateCsv } from '../index';
import type { TemplateFieldKinds } from '../index';
import { addonRows, errorCode, row, TAX_FIELD_KINDS } from './fixtures/tax-csv';

describe('parseTemplateCsv on the l10n_be_pos_restaurant tax file', () => {
  it('parses the alcohol tax with its four repartition lines', () => {
    expect(parseTemplateCsv(addonRows(), TAX_FIELD_KINDS)).toEqual({
      tax_alcohol_luxury: {
        sequence: 10,
        description: 'Sale of alcohol and luxury goods',
        invoice_label: '21%',
        name: '21% Alcohol/Luxury',
        amount: 21,
        amount_type: 'percent',
        type_tax_use: 'sale',
        tax_group_id: 'tax_group_tva_21',
        tax_scope: 'consu',
        repartition_line_ids: [
          {
            command: 'create',
            values: { repartition_type: 'base', document_type: 'invoice', tag_ids: '03' },
          },
          {
            command: 'create',
            values: {
              repartition_type: 'tax',
              document_type: 'invoice',
              tag_ids: '54',
              account_id: 'a451',
            },
          },
          {
            command: 'create',
            values: { repartition_type: 'base', document_type: 'refund', tag_ids: '49' },
          },
          {
            command: 'create',
            values: {
              repartition_type: 'tax',
              document_type: 'refund',
              tag_ids: '64',
              account_id: 'a451',
            },
          },
        ],
        'name@fr': '21% Alcool/Luxe',
        'name@nl': '21% Alcohol/Luxe',
        'name@de': '21% Alkohol/Luxusgüter',
        'description@fr': "Vente d'alcool et de produits de luxes",
        'description@nl': 'Verkoop van alcohol en luxegoederen',
        'description@de': 'Verkauf von Alkohol und Luxusgütern',
        fiscal_position_ids: 'fiscal_position_template_1,fiscal_position_template_5',
      },
    });
  });
});

describe('parseTemplateCsv evaluation', () => {
  it('evaluates boolean, integer and float fields and strips char fields', () => {
    const rows = [
      row({ id: 't', sequence: '7', amount: '6.5', active: 'False', name: '  spaced  ' }),
    ];
    expect(parseTemplateCsv(rows, TAX_FIELD_KINDS)).toEqual({
      t: { sequence: 7, amount: 6.5, active: false, name: 'spaced' },
    });
  });

  it('keeps @ translation columns as text, whatever the base field kind', () => {
    const rows = [row({ id: 't', name: '10', 'name@fr': '10' })];
    const kinds: TemplateFieldKinds = { ...TAX_FIELD_KINDS, name: 'integer' };
    expect(parseTemplateCsv(rows, kinds)).toEqual({ t: { name: 10, 'name@fr': '10' } });
  });

  it('skips empty cells and unknown non-translation columns', () => {
    const rows = [row({ id: 't', name: 'Tax', active: '', unknown: 'x' })];
    expect(parseTemplateCsv(rows, TAX_FIELD_KINDS)).toEqual({ t: { name: 'Tax' } });
  });

  it('starts a new record on a new id row and appends after it', () => {
    const rows = [
      row({ id: 'a', name: 'A', 'repartition_line_ids/tag_ids': '1' }),
      row({ id: 'b', name: 'B' }),
      row({ 'repartition_line_ids/tag_ids': '2' }),
    ];
    const parsed = parseTemplateCsv(rows, TAX_FIELD_KINDS);
    expect(parsed['a']?.['repartition_line_ids']).toEqual([
      { command: 'create', values: { tag_ids: '1' } },
    ]);
    expect(parsed['b']?.['repartition_line_ids']).toEqual([
      { command: 'create', values: { tag_ids: '2' } },
    ]);
  });

  it('merges a repeated id row into the same record', () => {
    const rows = [row({ id: 't', name: 'First' }), row({ id: 't', sequence: '3' })];
    expect(parseTemplateCsv(rows, TAX_FIELD_KINDS)).toEqual({
      t: { name: 'First', sequence: 3 },
    });
  });

  it('creates one command per path and row, not per cell', () => {
    const rows = [
      row({
        id: 't',
        'repartition_line_ids/repartition_type': 'base',
        'repartition_line_ids/document_type': 'invoice',
      }),
    ];
    expect(parseTemplateCsv(rows, TAX_FIELD_KINDS)['t']?.['repartition_line_ids']).toEqual([
      { command: 'create', values: { repartition_type: 'base', document_type: 'invoice' } },
    ]);
  });

  it('rejects a continuation row before any id row', () => {
    expect(
      errorCode(() =>
        parseTemplateCsv([row({ 'repartition_line_ids/tag_ids': '1' })], TAX_FIELD_KINDS),
      ),
    ).toBe('orphan_template_row');
  });

  it('rejects an invalid literal for a numeric field', () => {
    expect(
      errorCode(() => parseTemplateCsv([row({ id: 't', sequence: 'abc' })], TAX_FIELD_KINDS)),
    ).toBe('invalid_csv_literal');
  });
});
