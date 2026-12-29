// Wi-Fi QR and access-point SSID decisions.
// Source: odoo-old/addons/iot_drivers/tools/wifi.py (pinned 67611077d3ee):
// - get_access_point_ssid :219-229
// - get_qr_data_for_wifi :291-299

export interface WifiQrInput {
  readonly isAccessPoint: boolean;
  readonly accessPointSsid?: string | null;
  readonly wifiSsid?: string | null;
  readonly wifiPassword?: string | null;
}

export function buildAccessPointSsid(identifier: string): string {
  // Mirrors wifi.get_access_point_ssid: "IoTBox-" + (identifier or random token).
  // The caller supplies the fallback identifier/token when missing.
  return `IoTBox-${identifier}`;
}

export function getQrDataForWifi(input: WifiQrInput): string | null {
  if (input.isAccessPoint) {
    const ssid = input.accessPointSsid;
    return ssid ? `WIFI:S:${ssid};T:nopass;;;` : null;
  }
  const ssid = input.wifiSsid;
  const password = input.wifiPassword;
  if (ssid && password) {
    return `WIFI:S:${ssid};T:WPA;P:${password};;;`;
  }
  return null;
}
