// IoT Box identity and change-detection decisions.
// Source: odoo-old/addons/iot_drivers/main.py (pinned 67611077d3ee):
// - Manager._get_domain :53-63
// - Manager._get_changes_to_send :65-107
// - Manager._send_all_devices payload shape :109-170 (iot_box/devices_list)

export interface IotBoxIdentity {
  readonly identifier?: string;
  readonly ip?: string | null;
  readonly subject?: string | null;
}

export interface IotDeviceRecord {
  readonly device_name: string;
  readonly device_type: string;
  readonly device_connection: string;
  readonly device_identifier: string;
}

/**
 * Compute the IoT Box domain from the configured subject and IP address.
 * Mirrors Manager._get_domain: when both subject and ip exist, dash the IP and
 * append the subject without its leading '*'; otherwise fall back to the IP or
 * the loopback address.
 */
export function computeIotBoxDomain(identity: IotBoxIdentity): string {
  const subject = identity.subject ?? '';
  const ipAddr = identity.ip ?? '';
  if (subject && ipAddr) {
    return ipAddr.replaceAll('.', '-') + subject.replace(/^\*/, '');
  }
  return ipAddr || '127.0.0.1';
}

export interface IotBoxSnapshot {
  readonly deviceKeys: readonly string[];
  readonly unsupportedKeys: readonly string[];
  readonly domain: string;
  readonly version: string;
}

export interface IotBoxState extends IotBoxSnapshot {
  readonly identifier: string;
}

export interface ChangeDetectionInput {
  readonly previous: IotBoxSnapshot;
  readonly currentDevices: Readonly<Record<string, IotDeviceRecord>>;
  readonly unsupportedDevices: Readonly<Record<string, unknown>>;
  readonly identity: IotBoxIdentity;
  readonly version: string;
}

export interface ChangeDetectionResult {
  readonly changed: boolean;
  readonly next: IotBoxSnapshot;
  readonly domainChanged: boolean;
  readonly versionChanged: boolean;
  readonly devicesChanged: boolean;
}

/**
 * Detect whether the IoT Box state changed since the last send.
 * Mirrors Manager._get_changes_to_send: a change in device key sets snapshots
 * the device maps; a domain or version change is also reported. The caller owns
 * logging and mutating the manager instance.
 */
export function detectIotBoxChanges(input: ChangeDetectionInput): ChangeDetectionResult {
  const currentDeviceKeys = Object.keys(input.currentDevices).sort();
  const currentUnsupportedKeys = Object.keys(input.unsupportedDevices).sort();
  const devicesChanged =
    !sameStringList(currentDeviceKeys, input.previous.deviceKeys) ||
    !sameStringList(currentUnsupportedKeys, input.previous.unsupportedKeys);
  const domain = computeIotBoxDomain(input.identity);
  const domainChanged = input.previous.domain !== domain;
  const versionChanged = input.previous.version !== input.version;

  return {
    changed: devicesChanged || domainChanged || versionChanged,
    devicesChanged,
    domainChanged,
    versionChanged,
    next: {
      deviceKeys: devicesChanged ? currentDeviceKeys : input.previous.deviceKeys,
      unsupportedKeys: devicesChanged ? currentUnsupportedKeys : input.previous.unsupportedKeys,
      domain,
      version: input.version,
    },
  };
}

function sameStringList(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/** Shape of one device entry sent to /iot/setup (main.py:144-156). */
export interface SetupDevicePayload {
  readonly name: string;
  readonly type: string;
  readonly connection: string;
}

export function buildDevicesPayload(
  devices: Readonly<Record<string, IotDeviceRecord>>,
  unsupportedDevices: Readonly<
    Record<string, SetupDevicePayload & { readonly identifier?: string }>
  >,
): Record<string, SetupDevicePayload> {
  const out: Record<string, SetupDevicePayload> = {};
  for (const [identifier, device] of Object.entries(devices)) {
    const key = device.device_identifier || identifier;
    out[key] = {
      name: device.device_name,
      type: device.device_type,
      connection: device.device_connection,
    };
  }
  for (const [identifier, device] of Object.entries(unsupportedDevices)) {
    out[identifier] = { name: device.name, type: device.type, connection: device.connection };
  }
  return out;
}
