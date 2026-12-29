// Port of Odoo 20 api_doc's static/src/doc_client.js and
// static/src/utils/doc_ui_store.js pure decisions: responsive breakpoints,
// panel/overlay handling and URL selection.

export interface DocUILayout {
  isSmall: boolean;
  isMedium: boolean;
  size: number;
}

export interface DocPanelState {
  showSidebar: boolean;
  showAside: boolean;
}

/** Odoo's isSmall: the sidebar becomes an overlay below 960px. */
export function isSmall(width: number): boolean {
  return width < 960;
}

/** Odoo's isMedium: the aside becomes an overlay below 1200px. */
export function isMedium(width: number): boolean {
  return width < 1200;
}

/** Port of useDocUI's reactive values. */
export function docUILayout(width: number): DocUILayout {
  return { isSmall: isSmall(width), isMedium: isMedium(width), size: width };
}

/** Port of DocClient.hasOverlayOpen. */
export function hasOverlayOpen(ui: DocUILayout, panels: DocPanelState): boolean {
  return (ui.isSmall && panels.showSidebar) || (ui.isMedium && panels.showAside);
}

/** Port of the Escape handler: close panels only when no modal is open. */
export function shouldClosePanelsOnEscape(
  ui: DocUILayout,
  panels: DocPanelState,
  hasModalOpen: boolean,
): boolean {
  return hasOverlayOpen(ui, panels) && !hasModalOpen;
}

/** Port of DocClient.closePanels. */
export function closePanels(ui: DocUILayout, panels: DocPanelState): DocPanelState {
  return {
    showSidebar: ui.isSmall ? false : panels.showSidebar,
    showAside: ui.isMedium ? false : panels.showAside,
  };
}

export interface DocUrlModel {
  model: string;
  methods: readonly string[];
  fields: Record<string, unknown>;
}

export interface DocUrlTarget {
  model?: string;
  method?: string;
  field?: string;
}

/**
 * Port of DocClient.selectUrlModel: the model from /doc/<model> and the
 * method or field from the hash. `locationHash` may include the leading #.
 */
export function selectUrlTarget(
  pathname: string,
  locationHash: string,
  models: readonly DocUrlModel[],
): DocUrlTarget {
  const parts = pathname.split('/');
  const docIndex = parts.indexOf('doc');
  const urlModel = parts[docIndex + 1];
  const model = models.find((candidate) => candidate.model === urlModel);
  const target: DocUrlTarget = {};
  if (model) {
    target.model = model.model;
  }
  const hash = locationHash.startsWith('#') ? locationHash.slice(1) : locationHash;
  if (model && hash) {
    if (model.methods.includes(hash)) {
      target.method = hash;
    } else if (model.fields[hash]) {
      target.field = hash;
    }
  }
  return target;
}
