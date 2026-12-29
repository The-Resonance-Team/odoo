// Port of Odoo 20 api_doc's static/src/utils/doc_model_search.js: fuzzy model,
// field and method search for the documentation client.
//
// The web client's localeCompare comes from @web/core/l10n/utils; it is
// reproduced here (numeric collation, empty strings last) so the search order
// is deterministic, and can be overridden by the caller.

export interface DocIndexModelEntry {
  model: string;
  name: string;
  fields: Record<string, { string: string }>;
  methods: readonly string[];
}

export interface DocSearchFilters {
  models?: boolean;
  fields?: boolean;
  methods?: boolean;
}

export interface DocSearchResult<M> {
  priority: number;
  model: M;
  field?: string;
  method?: string;
  type: 'model' | 'field' | 'method';
  label: string;
  path: string;
}

export type LocaleCompare = (a: unknown, b: unknown, options?: { emptyLast?: boolean }) => number;

/** Port of @web/core/l10n/utils localeCompare with the caller's locale. */
export function createLocaleCompare(locale = 'en-US'): LocaleCompare {
  let collator: Intl.Collator;
  try {
    collator = new Intl.Collator(locale, { numeric: true });
  } catch {
    collator = new Intl.Collator('en-US', { numeric: true });
  }
  return (a, b, { emptyLast = true } = {}) => {
    const left = a ? String(a) : '';
    const right = b ? String(b) : '';
    if (emptyLast) {
      if (left && !right) {
        return -1;
      }
      if (!left && right) {
        return 1;
      }
    }
    return collator.compare(left, right);
  };
}

/** Port of simplifyString: trim, lowercase and keep letters and digits. */
export function simplifyString(str: string | null | undefined): string {
  return (
    str
      ?.trim()
      .toLowerCase()
      .replace(/[^a-zA-Z\d]/g, '') ?? ''
  );
}

/**
 * Port of the private stringMatch. The query is expected to be simplified
 * already; the ratio divides by the raw string length, as Odoo does.
 */
export function stringMatch(query: string, str: string): number {
  if (simplifyString(str).includes(query)) {
    return query.length / str.length;
  }
  return 0;
}

/** Port of search: gather matching models/fields/methods and order by priority then label. */
export function search<M extends DocIndexModelEntry>(
  models: readonly M[],
  query: string,
  filters: DocSearchFilters,
  compare: LocaleCompare = createLocaleCompare(),
): DocSearchResult<M>[] {
  const simplified = simplifyString(query);
  const results: DocSearchResult<M>[] = [];
  for (const model of models) {
    const modelMatch = stringMatch(simplified, model.model);
    const modelNameMatch = stringMatch(simplified, model.name);
    if (filters.models && (modelMatch > 0 || modelNameMatch > 0)) {
      results.push({
        priority: 10 * Math.max(modelMatch, modelNameMatch),
        model,
        type: 'model',
        label: model.name,
        path: model.model,
      });
    }
    if (filters.fields) {
      for (const field in model.fields) {
        const path = `${model.model}/${field}`;
        const pathMatch = stringMatch(simplified, path);
        const fieldMatch = stringMatch(simplified, field);
        const labelMatch = stringMatch(simplified, model.fields[field].string);
        if (pathMatch > 0 || fieldMatch > 0 || labelMatch > 0) {
          results.push({
            priority: 5 * Math.max(pathMatch, fieldMatch, labelMatch),
            model,
            field,
            type: 'field',
            label: model.fields[field].string,
            path,
          });
        }
      }
    }
    if (filters.methods) {
      for (const method of model.methods) {
        const path = `${model.model}/${method}`;
        const pathMatch = stringMatch(simplified, path);
        const methodMatch = stringMatch(simplified, method);
        if (pathMatch > 0 || methodMatch > 0) {
          results.push({
            priority: 5 * Math.max(pathMatch, methodMatch),
            model,
            method,
            type: 'method',
            label: method,
            path,
          });
        }
      }
    }
  }
  results.sort((a, b) => {
    if (a.priority === b.priority) {
      return compare(a.label, b.label);
    }
    return b.priority - a.priority;
  });
  return results;
}
