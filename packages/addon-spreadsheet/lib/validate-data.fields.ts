import {
  XML_ID_URL_PREFIX,
  JsonRecord,
  asRecord,
  asArray,
  asString,
  markdownLinkUrls,
  odooViewLinks,
  odooCharts,
  removeAggregator,
  domainFields,
} from './validate-data';

function pivotMeasureFields(pivot: JsonRecord): string[] {
  const measures: string[] = [];
  for (const measure of asArray(pivot['measures'])) {
    if (typeof measure === 'string') {
      measures.push(measure);
      continue;
    }
    const rec = asRecord(measure);
    if (!rec) continue;
    if ('computedBy' in rec) continue;
    if (typeof rec['field'] === 'string') measures.push(rec['field']);
    else if (typeof rec['name'] === 'string') measures.push(rec['name']);
    else if (typeof rec['fieldName'] === 'string') measures.push(rec['fieldName']);
  }
  return measures.filter((m) => m !== '__count');
}

function groupByNames(items: unknown): string[] {
  // columns/rows: strings (legacy) or objects with name/fieldName.
  return asArray(items).flatMap((item) => {
    if (typeof item === 'string') return [item];
    const rec = asRecord(item);
    if (!rec) return [];
    const name = rec['name'] ?? rec['fieldName'];
    return typeof name === 'string' ? [name] : [];
  });
}

/** Returns [model, field names] used in a pivot definition. */
export function pivotFields(pivot: unknown): [string, Set<string>] {
  const p = asRecord(pivot) ?? {};
  const model = asString(p['model']) ?? '';
  const fields = new Set<string>([
    ...asArray(p['colGroupBys']).filter((v): v is string => typeof v === 'string'),
    ...groupByNames(p['columns']),
    ...asArray(p['rowGroupBys']).filter((v): v is string => typeof v === 'string'),
    ...groupByNames(p['rows']),
    ...pivotMeasureFields(p),
    ...domainFields(p['domain']),
  ]);
  const sortedColumn = asRecord(p['sortedColumn']);
  const measure = asString(sortedColumn?.['measure']);
  if (measure && !measure.startsWith('__count')) fields.add(measure);
  return [model, fields];
}

function listOrderFields(listDefinition: JsonRecord): string[] {
  return asArray(listDefinition['orderBy']).flatMap((order) => {
    const rec = asRecord(order);
    const name = rec?.['name'];
    return typeof name === 'string' ? [name] : [];
  });
}

function listColumnsFields(listDefinition: JsonRecord): string[] {
  return asArray(listDefinition['columns']).flatMap((col) => {
    if (typeof col === 'string') return [col];
    const rec = asRecord(col);
    if (!rec || 'computedBy' in rec) return [];
    return typeof rec['name'] === 'string' ? [rec['name']] : [];
  });
}

/** Returns [model, field names] used in a list definition. */
export function listFields(listDefinition: unknown): [string, Set<string>] {
  const l = asRecord(listDefinition) ?? {};
  const model = asString(l['model']) ?? '';
  const fields = new Set<string>([
    ...listColumnsFields(l),
    ...listOrderFields(l),
    ...domainFields(l['domain']),
  ]);
  return [model, fields];
}

function stringList(value: unknown): string[] {
  return asArray(value).filter((v): v is string => typeof v === 'string');
}

/** Returns [model, field names] used in a chart definition. */
export function chartFields(chart: unknown): [string, Set<string>] {
  const c = asRecord(chart) ?? {};
  const metaData = asRecord(c['metaData']) ?? {};
  const searchParams = asRecord(c['searchParams']) ?? {};
  const model = asString(metaData['resModel']) ?? '';
  const fields = new Set<string>([
    ...stringList(metaData['groupBy']),
    ...stringList(searchParams['groupBy']),
    ...stringList(searchParams['orderBy']),
    ...domainFields(searchParams['domain']),
  ]);
  const measure = asString(metaData['measure']);
  if (measure && measure !== '__count') fields.add(measure);
  return [model, fields];
}

function addField(map: Map<string, Set<string>>, model: string, field: string): void {
  if (!model || !field) return;
  let set = map.get(model);
  if (!set) {
    set = new Set<string>();
    map.set(model, set);
  }
  set.add(field);
}

function toObject(map: Map<string, Set<string>>): Record<string, Set<string>> {
  const out: Record<string, Set<string>> = {};
  for (const [k, v] of map.entries()) out[k] = v;
  return out;
}

/** Returns field names used in global filter definitions, grouped by model. */
export function filterFields(data: unknown): Record<string, Set<string>> {
  const root = asRecord(data) ?? {};
  const byModel = new Map<string, Set<string>>();
  const charts = odooCharts(data);
  const version = root['odooVersion'];

  if (typeof version === 'number' && version < 5) {
    for (const filter of asArray(root['globalFilters'])) {
      const f = asRecord(filter);
      if (!f) continue;
      const pivotFieldsMatch = asRecord(f['pivotFields']) ?? {};
      for (const [pivotId, matching] of Object.entries(pivotFieldsMatch)) {
        const model = asString(asRecord(asRecord(root['pivots'])?.[pivotId])?.['model']);
        const field = asString(asRecord(matching)?.['field']);
        if (model && field) addField(byModel, model, field);
      }
      const listFieldsMatch = asRecord(f['listFields']) ?? {};
      for (const [listId, matching] of Object.entries(listFieldsMatch)) {
        const model = asString(asRecord(asRecord(root['lists'])?.[listId])?.['model']);
        const field = asString(asRecord(matching)?.['field']);
        if (model && field) addField(byModel, model, field);
      }
      const graphFieldsMatch = asRecord(f['graphFields']) ?? {};
      for (const [chartId, matching] of Object.entries(graphFieldsMatch)) {
        const chart = charts.find((c) => c['id'] === chartId);
        const model = asString(asRecord(chart?.['metaData'])?.['resModel']);
        const field = asString(asRecord(matching)?.['field']);
        if (model && field) addField(byModel, model, field);
      }
    }
  } else {
    const pivots = asRecord(root['pivots']) ?? {};
    for (const pivot of Object.values(pivots)) {
      const p = asRecord(pivot);
      if (!p) continue;
      const type = asString(p['type']) ?? 'ODOO';
      if (type !== 'ODOO') continue;
      const model = asString(p['model']);
      const field = asString(asRecord(p['fieldMatching'])?.['chain']);
      if (model && field) addField(byModel, model, field);
    }
    const lists = asRecord(root['lists']) ?? {};
    for (const list of Object.values(lists)) {
      const l = asRecord(list);
      if (!l) continue;
      const model = asString(l['model']);
      const field = asString(asRecord(l['fieldMatching'])?.['chain']);
      if (model && field) addField(byModel, model, field);
    }
    for (const chart of charts) {
      const model = asString(asRecord(chart['metaData'])?.['resModel']);
      const field = asString(asRecord(chart['fieldMatching'])?.['chain']);
      if (model && field) addField(byModel, model, field);
    }
  }

  return toObject(byModel);
}

/** Returns [model, field names] used in an embedded odoo view link. */
export function odooViewFieldNames(view: unknown): [string, Set<string>] {
  const v = asRecord(view) ?? {};
  const action = asRecord(v['action']) ?? {};
  const model = asString(action['modelName']) ?? '';
  return [model, new Set(domainFields(action['domain']))];
}

function extractFields(
  extractFn: (item: unknown) => [string, Set<string>],
  items: unknown[],
): Record<string, Set<string>> {
  const byModel = new Map<string, Set<string>>();
  for (const item of items) {
    const [model, fields] = extractFn(item);
    if (!model) continue;
    let set = byModel.get(model);
    if (!set) {
      set = new Set<string>();
      byModel.set(model, set);
    }
    for (const field of fields) set.add(removeAggregator(field));
  }
  return toObject(byModel);
}

function mergeFieldMaps(...maps: Array<Record<string, Set<string>>>): Record<string, Set<string>> {
  const byModel = new Map<string, Set<string>>();
  for (const map of maps) {
    for (const [model, fields] of Object.entries(map)) {
      let set = byModel.get(model);
      if (!set) {
        set = new Set<string>();
        byModel.set(model, set);
      }
      for (const field of fields) set.add(field);
    }
  }
  return toObject(byModel);
}

/** Returns all fields grouped by model used in the spreadsheet. */
export function fieldsInSpreadsheet(data: unknown): Record<string, Set<string>> {
  const root = asRecord(data) ?? {};
  const pivots = asArray(Object.values(asRecord(root['pivots']) ?? {})).filter((p) => {
    const rec = asRecord(p);
    return (asString(rec?.['type']) ?? 'ODOO') === 'ODOO';
  });
  return mergeFieldMaps(
    extractFields(listFields, Object.values(asRecord(root['lists']) ?? {})),
    extractFields(pivotFields, pivots),
    extractFields(chartFields, odooCharts(data)),
    extractFields(odooViewFieldNames, odooViewLinks(data)),
    filterFields(data),
  );
}

/** Returns menu xml ids referenced by the spreadsheet. */
export function menusXmlIdsInSpreadsheet(data: unknown): Set<string> {
  const root = asRecord(data) ?? {};
  const refs = asRecord(root['chartOdooMenusReferences']) ?? {};
  const ids = new Set<string>();
  for (const value of Object.values(refs)) {
    if (typeof value === 'string') ids.add(value);
  }
  for (const url of markdownLinkUrls(data)) {
    if (url.startsWith(XML_ID_URL_PREFIX)) ids.add(url.slice(XML_ID_URL_PREFIX.length));
  }
  return ids;
}
