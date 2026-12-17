// Entry point of the web client in the monorepo build.
//
// The order matters: the session global must exist before @web/session loads,
// every module of the asset bundle must run (patches, services) before the
// webclient starts, and every XML template must be registered before mount.
import './session-bootstrap';
import './generated/asset-modules';
import './generated/asset-styles';
import './templates-registry';
import { rpc } from '@web/core/network/rpc';

import { installRpcBridge } from './core/network/rpc-bridge';

installRpcBridge({ transport: rpc, fallback: true });

import '@web/main';
