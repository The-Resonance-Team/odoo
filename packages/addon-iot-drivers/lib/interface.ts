// Interface device detection and registry decisions.
// Source: odoo-old/addons/iot_drivers/interface.py (pinned 67611077d3ee):
// - Interface.update_iot_devices :87-105
// - Interface.add_device/remove_device :50-86

export interface SupportedDriverDescriptor {
  readonly name: string;
  readonly priority: number;
  readonly supported: (device: unknown) => boolean;
}

export interface UnsupportedDeviceRecord {
  readonly name: string;
  readonly identifier: string;
  readonly type: 'unsupported';
  readonly connection: string;
}

/**
 * Pick the highest-priority driver that supports a device.
 * Mirrors Interface.add_device: first supported driver in the interface's
 * priority-sorted driver list.
 */
export function selectSupportedDriver<T extends SupportedDriverDescriptor>(
  drivers: readonly T[],
  device: unknown,
): T | null {
  for (const driver of drivers) {
    if (driver.supported(device)) return driver;
  }
  return null;
}

export function unsupportedDeviceRecord(
  identifier: string,
  interfaceName: string,
): UnsupportedDeviceRecord {
  const deviceType = interfaceName.toLowerCase().replace('interface', '');
  return {
    name: `Unknown device (${deviceType})`,
    identifier,
    type: 'unsupported',
    connection: deviceType === 'usb' ? 'direct' : deviceType,
  };
}

export interface UpdatePlan {
  readonly added: readonly string[];
  readonly removed: readonly string[];
  readonly unsupportedRetry: readonly string[];
  readonly nextDetected: readonly string[];
}

/**
 * Compute which identifiers to add/remove/retry for a scan result.
 * Mirrors Interface.update_iot_devices: added = devices.keys() minus
 * previously detected, removed = previously detected minus devices.keys(),
 * unsupported devices still present in the scan are retried, and
 * _detected_devices becomes the current key set.
 */
export function planInterfaceUpdate(
  scannedDevices: ReadonlySet<string> | readonly string[],
  previouslyDetected: ReadonlySet<string> | readonly string[],
  unsupportedDevices: Readonly<Record<string, unknown>>,
): UpdatePlan {
  const scanned = new Set(scannedDevices);
  const previous = new Set(previouslyDetected);
  const added: string[] = [];
  const removed: string[] = [];
  const unsupportedRetry: string[] = [];

  for (const key of previous) {
    if (!scanned.has(key)) removed.push(key);
  }
  for (const key of scanned) {
    if (!previous.has(key)) added.push(key);
    if (Object.prototype.hasOwnProperty.call(unsupportedDevices, key)) unsupportedRetry.push(key);
  }

  return {
    added: added.sort(),
    removed: removed.sort(),
    unsupportedRetry: unsupportedRetry.sort(),
    nextDetected: [...scanned].sort(),
  };
}

export type AddDeviceDecision =
  | { readonly kind: 'already-known' }
  | { readonly kind: 'supported'; readonly driverName: string; readonly removeUnsupported: boolean }
  | { readonly kind: 'unsupported'; readonly record: UnsupportedDeviceRecord }
  | { readonly kind: 'ignored' };

export function decideAddDevice(
  identifier: string,
  device: unknown,
  options: {
    readonly known: boolean;
    readonly unsupportedKnown: boolean;
    readonly allowUnsupported: boolean;
    readonly interfaceName: string;
    readonly drivers: readonly SupportedDriverDescriptor[];
  },
): AddDeviceDecision {
  if (options.known) return { kind: 'already-known' };
  const supported = selectSupportedDriver(options.drivers, device);
  if (supported) {
    return {
      kind: 'supported',
      driverName: supported.name,
      removeUnsupported: options.unsupportedKnown,
    };
  }
  if (options.allowUnsupported && !options.unsupportedKnown) {
    return {
      kind: 'unsupported',
      record: unsupportedDeviceRecord(identifier, options.interfaceName),
    };
  }
  return { kind: 'ignored' };
}

export function sortDriversByPriority<T extends { readonly priority: number }>(
  drivers: readonly T[],
): T[] {
  return [...drivers].sort((a, b) => b.priority - a.priority);
}
