// Entry point of the web client in the monorepo build.
//
// The session must be in place before any module reads it (session.js
// snapshots it at load and deletes the global), so it is loaded first and the
// rest of the app is imported afterwards, in order: every module of the asset
// bundle (patches, services), the styles, the XML templates, and finally the
// webclient entry point.
import { loadSession } from './session-bootstrap';

await loadSession();
await import('./generated/asset-modules');
await import('./generated/asset-styles');
await import('./templates-registry');
await import('@web/main');
