// Pure port of the base container helpers.
// Source: odoo-old/addons/html_editor/static/src/utils/base_container.js
// (commit 67611077d3ee). Element creation stays with the caller.

export const BASE_CONTAINER_CLASS = 'o-paragraph';
export const SUPPORTED_BASE_CONTAINER_NAMES = ['P', 'DIV'];

/** Resolve the node name to a supported base container (default P). */
export function resolveBaseContainerName(nodeName?: string): string {
  return nodeName && SUPPORTED_BASE_CONTAINER_NAMES.includes(nodeName) ? nodeName : 'P';
}

/** Selector for one base container name, or the global selector. */
export function getBaseContainerSelector(nodeName?: string): string {
  if (!nodeName) {
    return baseContainerGlobalSelector;
  }
  const name = resolveBaseContainerName(nodeName);
  const suffix = name === 'P' ? '' : `.${BASE_CONTAINER_CLASS}`;
  return `${name}${suffix}`;
}

export const baseContainerGlobalSelector = `:is(${SUPPORTED_BASE_CONTAINER_NAMES.map((name) =>
  getBaseContainerSelector(name),
).join(',')})`;
