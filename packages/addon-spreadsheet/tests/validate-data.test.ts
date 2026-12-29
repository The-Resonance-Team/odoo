import { describe, expect, it } from 'bun:test';
import {
  chartFields,
  domainFields,
  fieldsInSpreadsheet,
  filterFields,
  linksUrls,
  listFields,
  markdownLinkUrls,
  menusXmlIdsInSpreadsheet,
  odooCharts,
  odooViewLinks,
  pivotFields,
  removeAggregator,
} from '../index';

describe('validate_data', () => {
  it('removes aggregator suffix', () => {
    expect(removeAggregator('amount:sum')).toBe('amount');
    expect(removeAggregator('amount')).toBe('amount');
  });

  it('extracts field names from array domains', () => {
    expect(
      domainFields([['foo', '=', 1], ['bar', 'in', [1, 2]], '&', ['baz', '!=', false]]),
    ).toEqual(['foo', 'bar', 'baz']);
    expect(domainFields([true, ['x', '=', 1], [1, '=', 1]])).toEqual(['x']);
  });

  it('extracts field names from string domains (best-effort)', () => {
    expect(domainFields("[('company_id', 'in', [1]), ('name', '=', 'x')]")).toEqual([
      'company_id',
      'name',
    ]);
    expect(domainFields('[["a", "=", 1]]')).toEqual(['a']);
  });

  it('extracts markdown/view links from cells', () => {
    const data = {
      sheets: [
        {
          cells: {
            A1: {
              content:
                '[link](odoo://view/{"action":{"modelName":"res.partner","domain":[["id","=",1]]}})',
            },
            A2: '[other](https://example.com)',
            A3: '[menu](odoo://ir_menu_xml_id/base.menu_apps)',
          },
        },
      ],
    };
    expect(linksUrls(data)).toEqual([
      'odoo://view/{"action":{"modelName":"res.partner","domain":[["id","=",1]]}}',
    ]);
    expect(markdownLinkUrls(data)).toContain('odoo://ir_menu_xml_id/base.menu_apps');
    expect(odooViewLinks(data)).toEqual([
      { action: { modelName: 'res.partner', domain: [['id', '=', 1]] } },
    ]);
  });

  it('extracts pivot fields', () => {
    const [model, fields] = pivotFields({
      model: 'sale.order',
      colGroupBys: ['team_id'],
      rowGroupBys: [],
      columns: [{ fieldName: 'user_id' }],
      rows: [{ name: 'stage_id' }],
      measures: ['amount_total:sum', { field: 'probability:avg' }, { name: '__count' }],
      domain: [['company_id', '=', 1]],
      sortedColumn: { measure: 'amount_total:sum' },
    });
    expect(model).toBe('sale.order');
    expect([...fields].sort()).toEqual(
      [
        'amount_total:sum',
        'company_id',
        'probability:avg',
        'stage_id',
        'team_id',
        'user_id',
      ].sort(),
    );
  });

  it('extracts list fields', () => {
    const [model, fields] = listFields({
      model: 'res.partner',
      columns: ['name', { name: 'email' }, { name: 'computed', computedBy: 'x' }],
      orderBy: [{ name: 'create_date' }],
      domain: [['active', '=', true]],
    });
    expect(model).toBe('res.partner');
    expect([...fields].sort()).toEqual(['active', 'create_date', 'email', 'name'].sort());
  });

  it('extracts chart fields', () => {
    const [model, fields] = chartFields({
      metaData: { resModel: 'crm.lead', groupBy: ['stage_id'], measure: 'revenue:sum' },
      searchParams: {
        groupBy: ['user_id'],
        orderBy: ['date_deadline'],
        domain: [['won', '=', true]],
      },
    });
    expect(model).toBe('crm.lead');
    expect([...fields].sort()).toEqual(
      ['date_deadline', 'revenue:sum', 'stage_id', 'user_id', 'won'].sort(),
    );
  });

  it('extracts global filter fields for legacy and current versions', () => {
    const legacy = {
      odooVersion: 4,
      pivots: { p1: { model: 'sale.order' } },
      lists: { l1: { model: 'res.partner' } },
      globalFilters: [
        {
          pivotFields: { p1: { field: 'company_id' } },
          listFields: { l1: { field: 'country_id' } },
          graphFields: {},
        },
      ],
    };
    expect(filterFields(legacy)).toEqual({
      'sale.order': new Set(['company_id']),
      'res.partner': new Set(['country_id']),
    });

    const current = {
      odooVersion: 6,
      pivots: { p1: { type: 'ODOO', model: 'sale.order', fieldMatching: { chain: 'company_id' } } },
      lists: { l1: { model: 'res.partner', fieldMatching: { chain: 'country_id' } } },
      sheets: [],
    };
    expect(filterFields(current)).toEqual({
      'sale.order': new Set(['company_id']),
      'res.partner': new Set(['country_id']),
    });
  });

  it('aggregates fields by model and removes aggregators', () => {
    const data = {
      pivots: {
        p1: {
          type: 'ODOO',
          model: 'sale.order',
          measures: ['amount_total:sum'],
          columns: [],
          rows: [],
          domain: [],
        },
      },
      lists: {
        l1: {
          model: 'sale.order',
          columns: ['name'],
          orderBy: [],
          domain: [['amount_total', '>', 0]],
        },
      },
      sheets: [],
    };
    expect(fieldsInSpreadsheet(data)).toEqual({
      'sale.order': new Set(['amount_total', 'name']),
    });
  });

  it('collects menu xml ids from references', () => {
    const data = {
      chartOdooMenusReferences: { c1: 'sale.sale_menu_root', c2: 'crm.crm_menu_root' },
      sheets: [{ cells: { A1: '[m](odoo://ir_menu_xml_id/base.menu_apps)' } }],
    };
    expect([...menusXmlIdsInSpreadsheet(data)].sort()).toEqual(
      ['base.menu_apps', 'crm.crm_menu_root', 'sale.sale_menu_root'].sort(),
    );
  });

  it('extracts odoo charts from figures and carousels', () => {
    const data = {
      odooVersion: '18.0',
      sheets: [
        {
          figures: [
            { id: 'f1', tag: 'chart', data: { type: 'odoo_bar', metaData: { resModel: 'x' } } },
            { id: 'f2', tag: 'chart', data: { type: 'line' } },
            {
              id: 'f3',
              tag: 'carousel',
              data: { chartDefinitions: { c1: { data: { type: 'odoo_pie' } } } },
            },
          ],
        },
      ],
    };
    const charts = odooCharts(data);
    expect(charts.map((c) => c['id']).sort()).toEqual(['c1', 'f1']);
  });
});
