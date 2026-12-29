// Port of the version endpoint shared by the RPC controllers.
// Source: odoo-old/addons/rpc/controllers/__init__.py:23-29

/** Routes served by `RPC.version` (`@route(['/web/version', '/json/version'])`). */
export const VERSION_ROUTES = ['/web/version', '/json/version'] as const;

/** `odoo.release.version_info` is a tuple of numbers and strings. */
export type VersionInfo = readonly (string | number)[];

export interface VersionPayload {
  readonly version_info: VersionInfo;
  readonly version: string;
}

/** The JSON body of `RPC.version`: `{version_info, version}` from odoo.release. */
export function versionPayload(versionInfo: VersionInfo, version: string): VersionPayload {
  return { version_info: versionInfo, version };
}
