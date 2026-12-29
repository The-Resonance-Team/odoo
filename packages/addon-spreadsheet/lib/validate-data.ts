const MARKDOWN_LINK_RE = /^\[([^[]+)\]\((.+)\)$/;
export const XML_ID_URL_PREFIX = 'odoo://ir_menu_xml_id/';
export const ODOO_VIEW_LINK_PREFIX = 'odoo://view/';

export type JsonRecord = Record<string, unknown>;

export function asRecord(value: unknown): JsonRecord | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as JsonRecord)
    : undefined;
}

export function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function asString(value: unknown): string | undefined {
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
