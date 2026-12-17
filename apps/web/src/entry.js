// Entry point of the web client in the monorepo build.
//
// The session must be in place before any module reads it (session.js
// snapshots it at load and deletes the global), and the OWL compatibility
// layer must run before owl2/utils captures the names it adds, so the boot is
// a sequence of dynamic imports rather than a static graph.
import { installRpcBridge } from './core/network/rpc-bridge';
import { loadSession } from './session-bootstrap';

await loadSession();
await import('@web/owl2/owl3_compatibility_layer');
await import('./generated/asset-modules');
await import('./generated/asset-styles');
await import('./templates-registry');

const { rpc } = await import('@web/core/network/rpc');
installRpcBridge({ transport: rpc, fallback: true });

await import('@web/main');
