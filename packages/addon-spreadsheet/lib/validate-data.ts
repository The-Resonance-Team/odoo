const MARKDOWN_LINK_RE = /^\[([^\[]+)\]\((.+)\)$/;
export const XML_ID_URL_PREFIX = 'odoo://ir_menu_xml_id/';
export const ODOO_VIEW_LINK_PREFIX = 'odoo://view/';

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as JsonRecord)
    : undefined;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function cellContent(cell: unknown): string {
  if (typeof cell === 'string') return cell;
  const rec = asRecord(cell);
  const content = rec?.['content'];
  return typeof content === 'string' ? content : '';
}

/** Returns all markdown link URLs in sheet cells (all prefixes). */
export function markdownLinkUrls(data: unknown): string[] {
  const root = asRecord(data);
  const urls: string[] = [];
  for (const sheet of asArray(root?.['sheets'])) {
    const sheetRec = asRecord(sheet);
    const cells = asRecord(sheetRec?.['cells']);
    if (!cells) continue;
    for (const cell of Object.values(cells)) {
      const match = MARKDOWN_LINK_RE.exec(cellContent(cell));
      if (match?.[2]) urls.push(match[2]);
    }
  }
  return urls;
}

/** Returns odoo://view/ markdown link URLs in sheet cells (matches Odoo links_urls). */
export function linksUrls(data: unknown): string[] {
  return markdownLinkUrls(data).filter((url) => url.startsWith(ODOO_VIEW_LINK_PREFIX));
}

/** Returns view definitions embedded in odoo://view/ link cells. */
export function odooViewLinks(data: unknown): JsonRecord[] {
  const views: JsonRecord[] = [];
  for (const url of linksUrls(data)) {
    const payload = url.slice(ODOO_VIEW_LINK_PREFIX.length);
    try {
      const parsed = JSON.parse(payload);
      const rec = asRecord(parsed);
      if (rec) views.push(rec);
    } catch {
      // Invalid embedded JSON is ignored; ORM-side validation is out of scope.
    }
  }
  return views;
}

function isOdooChart(version: unknown, definition: unknown): JsonRecord | undefined {
  const def = asRecord(definition);
  if (!def) return undefined;
  // Python: if version and (not isinstance(version, str) or version < "19.3.1"): old shape
  // else: new shape (dataSource.type == 'odoo')
  const oldShape =
    version !== undefined &&
    version !== null &&
    version !== false &&
    version !== 0 &&
    version !== '' &&
    (typeof version !== 'string' || version < '19.3.1');
  if (oldShape) {
    const data = asRecord(def['data']);
    const type = asString(data?.['type']);
    return type?.startsWith('odoo_') ? data : undefined;
  }
  const dataSource = asRecord(def['dataSource']);
  if (dataSource?.['type'] === 'odoo') return { ...dataSource };
  return undefined;
}

function getOdooChartsFromCarousel(version: unknown, carousel: unknown): JsonRecord[] {
  const car = asRecord(carousel);
  const defs = asRecord(car?.['chartDefinitions']);
  if (!defs) return [];
  const charts: JsonRecord[] = [];
  for (const [chartId, chart] of Object.entries(defs)) {
    const data = isOdooChart(version, chart);
    if (data) charts.push({ ...data, id: chartId });
  }
  return charts;
}

/** Returns all Odoo chart definitions in the spreadsheet. */
export function odooCharts(data: unknown): JsonRecord[] {
  const root = asRecord(data);
  const version = root?.['odooVersion'];
  const figuresOut: JsonRecord[] = [];
  for (const sheet of asArray(root?.['sheets'])) {
    const sheetRec = asRecord(sheet);
    for (const figure of asArray(sheetRec?.['figures'])) {
      const fig = asRecord(figure);
      if (!fig) continue;
      const tag = fig['tag'];
      if (tag === 'chart') {
        const dataSource = isOdooChart(version, fig);
        if (dataSource) figuresOut.push({ ...dataSource, id: fig['id'] });
      } else if (tag === 'carousel') {
        figuresOut.push(...getOdooChartsFromCarousel(version, fig['data']));
      }
    }
  }
  return figuresOut;
}

/** Removes the group operator suffix (e.g. "amount:sum" -> "amount"). */
export function removeAggregator(fieldName: string): string {
  return fieldName.split(':')[0] ?? fieldName;
}

const DOMAIN_OPERATORS = new Set(['&', '|', '!']);

function domainFieldNamesFromArray(domain: unknown[]): string[] {
  const fields: string[] = [];
  for (const leaf of domain) {
    if (leaf === true || leaf === false) continue;
    if (typeof leaf === 'string') continue;
    if (!Array.isArray(leaf) || leaf.length < 1) continue;
    const left = leaf[0];
    if (typeof left === 'string') fields.push(left);
    // numeric 0/1 left (true/false leaf) is ignored, matching Python.
  }
  return fields;
}

function domainFieldNamesFromString(domain: string): string[] {
  const trimmed = domain.trim();
  if (!trimmed) return [];
  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) return domainFieldNamesFromArray(parsed);
  } catch {
    // fall through to best-effort extraction
  }
  const fields: string[] = [];
  const leafRe = /(?:\(|\[)\s*['"]([^'"\n]+?)['"]\s*,/g;
  for (const m of trimmed.matchAll(leafRe)) {
    const name = m[1];
    if (name && !DOMAIN_OPERATORS.has(name)) fields.push(name);
  }
  return fields;
}

/** Returns field names used in a domain (array or string form). */
export function domainFields(domain: unknown): string[] {
  if (Array.isArray(domain)) return domainFieldNamesFromArray(domain);
  if (typeof domain === 'string') return domainFieldNamesFromString(domain);
  return [];
}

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
