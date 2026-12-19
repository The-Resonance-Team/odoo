// Serves the generated asset bundles to the web client's asset loader.
//
// The copied client loads a bundle by name through `assets.loadBundle`
// (@web/core/assets): Odoo fetches /web/bundle/<name> from the server and
// injects the scripts and stylesheets it returns. This SPA has no server
// rendering those asset templates, so every bundle of the manifest is
// generated at build time (src/generated/asset-bundles.js): the bridge
// replaces the fetch with dynamic imports of the local entry files, and keeps
// loading the vendored classic scripts as script tags, in Odoo's order.
//
// The client decides which bundle it needs (a graph view asks for
// web.assets_backend_lazy, the calendar for web.fullcalendar_lib, ...), so
// the bridge only maps names: a bundle the manifest does not define still
// goes through Odoo's original HTTP loader.
/** The local entry files generated for one bundle. */
export interface LocalBundle {
  readonly hash: string;
  readonly modules?: () => Promise<unknown>;
  readonly styles?: () => Promise<unknown>;
  readonly templates?: () => Promise<unknown>;
  readonly classic?: () => Promise<{ readonly scripts?: readonly string[] }>;
}

export type LocalBundles = Readonly<Record<string, LocalBundle>>;

/** The part of @web/core/assets' `assets` object the bridge replaces. */
export interface AssetTarget {
  loadBundle: (bundleName: string, options?: unknown) => Promise<unknown>;
}

export interface AssetBridgeOptions {
  readonly target: AssetTarget;
  readonly bundles: LocalBundles;
  /** Injects the classic scripts; defaults to script tags in `document`. */
  readonly loadScripts?: (urls: readonly string[]) => Promise<void>;
  readonly document?: Document;
}

/**
 * Loads classic scripts one after the other (they depend on each other) and
 * resolves once the last one has run.
 */
export function loadClassicScripts(
  urls: readonly string[],
  targetDocument: Document = globalThis.document,
): Promise<void> {
  return urls.reduce<Promise<void>>(
    (chain, url) =>
      chain.then(
        () =>
          new Promise<void>((resolve, reject) => {
            const script = targetDocument.createElement('script');
            script.src = url;
            script.onload = () => resolve();
            script.onerror = () => reject(new Error(`The loading of ${url} failed`));
            targetDocument.head.appendChild(script);
          }),
      ),
    Promise.resolve(),
  );
}

/**
 * Installs the local bundle loader and returns a function restoring the
 * previous loader (used by tests).
 */
export function installAssetBridge(options: AssetBridgeOptions): () => void {
  const { target, bundles } = options;
  const original = target.loadBundle.bind(target);
  const loadScripts =
    options.loadScripts ??
    ((urls: readonly string[]) => loadClassicScripts(urls, options.document));
  target.loadBundle = async (bundleName, loadOptions) => {
    const bundle = bundles[bundleName];
    if (!bundle) return original(bundleName, loadOptions);
    if (bundle.classic) {
      const { scripts } = await bundle.classic();
      if (scripts && scripts.length > 0) await loadScripts(scripts);
    }
    await bundle.modules?.();
    await bundle.styles?.();
    await bundle.templates?.();
    return [];
  };
  return () => {
    target.loadBundle = original;
  };
}
