// Entry point of the web client in the monorepo build.
//
// The order matters: the session global must exist before @web/session loads,
// and every XML template must be registered before the webclient mounts.
import './session-bootstrap';
import '@web/owl2/owl3_compatibility_layer';
import './templates-registry';
import '@web/main';
