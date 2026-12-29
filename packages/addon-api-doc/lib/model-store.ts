// Port of Odoo 20 api_doc's static/src/doc_model_store.js pure helpers: JSON
// parsing and the addon grouping of the model index. The reactive store, RPC
// and browser history stay with the caller.
import { type LocaleCompare, createLocaleCompare } from './model-search';

/** Port of tryParseJSON: only JSON objects (arrays included) survive, else null. */
export function tryParseJSON(jsonString: string): object | null {
  try {
    const json: unknown = JSON.parse(jsonString);
    return json && typeof json === 'object' ? json : null;
  } catch {
    return null;
  }
}

export interface AddonGroup<M> {
  name: string;
  models: M[];
}

/**
 * Port of the addon grouping in ModelStore.loadModels: group models by the
 * first segment of their technical name, fold groups of at most three models
 * into "other", and always keep an "other" group (even empty).
 */
export function groupModelsByAddon<M extends { model: string }>(
  models: readonly M[],
): AddonGroup<M>[] {
  const addons = new Map<string, AddonGroup<M>>();
  for (const model of models) {
    const addonName = model.model.split('.')[0];
    const addon = addons.get(addonName);
    if (addon) {
      addon.models.push(model);
    } else {
      addons.set(addonName, { name: addonName, models: [model] });
    }
  }
  const other: AddonGroup<M> = { name: 'other', models: [] };
  for (const [category, addon] of [...addons]) {
    if (addon.models.length <= 3) {
      other.models.push(...addon.models);
      addons.delete(category);
    }
  }
  addons.set('other', other);
  return [...addons.values()];
}

/** Port of the model list sort in loadModels. */
export function sortDocIndexModels<M extends { model: string }>(
  models: readonly M[],
  compare: LocaleCompare = createLocaleCompare(),
): M[] {
  return [...models].sort((a, b) => compare(a.model, b.model));
}
