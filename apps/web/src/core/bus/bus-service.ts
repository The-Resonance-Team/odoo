// Registers the rewrite bus client as Odoo's legacy "bus_service".
//
// Odoo 20 ships the bus as an OWL plugin in addons/bus/static/src/services.
// apps/web/web is the addons/web copy only, so nothing registers the bus
// here; the copied components resolve services by name through the legacy
// services registry, and the glue registers the same name.

import { registry } from '@web/core/registry';

import { BusClient, websocketUrl } from './bus-client';

/** Odoo's legacy bus_service descriptor: connects lazily on first use. */
export const busService = {
  start(): BusClient {
    return new BusClient({ url: websocketUrl() });
  },
};

registry.category('services').add('bus_service', busService);
