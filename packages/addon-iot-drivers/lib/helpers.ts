// Pure helper decisions from the IoT drivers tools.
// Source: odoo-old/addons/iot_drivers/tools/helpers.py (pinned 67611077d3ee):
// - get_identifier_string :111-113
// - compute_iot_handlers_addon_name :116-121
// - url_is_valid/parse_url :288-329
// - check_network :355-377
// - save_conf_server/disconnect_from_server values :242-287
// - get_update_day lives in upgrade.py but related config reset is here.

export function getIdentifierString(identifier: string): string {
  return identifier.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
}

export function computeIotHandlersAddonName(handlerKind: string, handlerFileName: string): string {
  return `odoo.addons.iot_drivers.iot_handlers.${handlerKind}.${handlerFileName.replace(/\.[^/.]+$/, '')}`;
}

export interface ParsedUrl {
  readonly url: string;
  readonly [key: string]: string;
}

export function isUrlValid(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname;
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      !!parsed.host &&
      host !== 'localhost'
    );
  } catch {
    return false;
  }
}

export function parseIoTUrl(url: string): ParsedUrl {
  if (!isUrlValid(url)) {
    throw new ValueError('Invalid URL provided.');
  }
  const parsed = new URL(url.trim());
  const searchParams: Record<string, string> = {};
  for (const [key, value] of parsed.searchParams.entries()) {
    if (!(key in searchParams)) searchParams[key] = value;
  }
  return {
    url: `${parsed.protocol}//${parsed.host}`,
    ...searchParams,
  };
}

export class ValueError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValueError';
  }
}

export type NetworkQuality = 'fast' | 'normal' | 'slow' | 'unreachable';

export function classifyNetworkQuality(
  packetLoss: number | null,
  avgLatency: number | null,
  isPrivateHost: boolean,
): NetworkQuality {
  const thresholds = isPrivateHost ? { fast: 5, normal: 20 } : { fast: 50, normal: 150 };
  if (packetLoss === null || packetLoss >= 50 || avgLatency === null) return 'unreachable';
  if (avgLatency < thresholds.fast && packetLoss < 1) return 'fast';
  if (avgLatency < thresholds.normal && packetLoss < 5) return 'normal';
  return 'slow';
}

export interface ServerConfValues {
  readonly remote_server: string;
  readonly token: string;
  readonly db_uuid: string;
  readonly enterprise_code: string;
  readonly db_name?: string | null;
}

export function buildServerConf(
  values: ServerConfValues,
): Record<string, string | null | undefined> {
  return {
    remote_server: values.remote_server,
    token: values.token,
    db_uuid: values.db_uuid,
    enterprise_code: values.enterprise_code,
    db_name: values.db_name,
  };
}

export function clearedServerConf(): Record<string, string> {
  return {
    remote_server: '',
    token: '',
    db_uuid: '',
    db_name: '',
    enterprise_code: '',
    screen_orientation: '',
    browser_url: '',
    iot_handlers_etag: '',
  };
}

export function parseTokenLegacyOrUrl(
  token: string,
): ParsedUrl | (ServerConfValues & { readonly url: string }) {
  const parts = token.split('|');
  if (parts.length === 4) {
    const [url, tokenValue, dbUuid, enterpriseCode] = parts;
    const parsed = parseIoTUrl(url);
    return {
      url: parsed.url,
      token: tokenValue,
      db_uuid: dbUuid,
      enterprise_code: enterpriseCode,
    };
  }
  return parseIoTUrl(token);
}
