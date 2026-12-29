// Pure res.config.settings QR page and QR zip decisions.
// Sources: odoo-old/addons/pos_self_order/models/res_config_settings.py:83-205.
// XLSX/zip/PNG/SVG generation and attachment storage stay with the caller.

import { buildQrCodeData } from './config-routes';
import { SelfOrderValidationError } from './errors';
import type { SelfOrderingMode, SelfOrderingServiceMode } from './selections';

export function splitEvery<T>(size: number, items: readonly T[]): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}

export function decodeUrl(url: string): string {
  try {
    return decodeURIComponent(url);
  } catch {
    return url;
  }
}

export function getPosQrStandsAction<T>(data: T) {
  return { type: 'ir.actions.client', tag: 'pos_qr_stands', params: { data } };
}

export function validateQrGenerationMode(mode: SelfOrderingMode): void {
  if (mode !== 'mobile' && mode !== 'consultation') {
    throw new SelfOrderValidationError(
      'QR codes can only be generated in mobile or consultation mode.',
    );
  }
}

export function validateQrGenerationTables(input: {
  readonly mode: SelfOrderingMode;
  readonly modulePosRestaurant: boolean;
  readonly tableCount: number;
}): void {
  validateQrGenerationMode(input.mode);
  if (input.modulePosRestaurant && input.tableCount === 0) {
    throw new SelfOrderValidationError(
      'In Self-Order mode, you must have at least one table to generate QR codes',
    );
  }
}

export interface QrTableInfo {
  readonly id: number;
  readonly identifier: string;
  readonly tableNumber: string | number;
  readonly floorName: string;
  readonly active?: boolean;
}

export interface QrFloorInfo {
  readonly name: string;
  readonly tables: readonly QrTableInfo[];
}

/** `generate_qr_codes_zip` plan (:107-170), without generating/writing the archive. */
export function planQrCodesZip(input: {
  readonly mode: SelfOrderingMode;
  readonly modulePosRestaurant: boolean;
  readonly configName: string;
  readonly floors: readonly QrFloorInfo[];
  readonly getUrl: (tableId?: number) => string;
}): {
  readonly qrImages: readonly { readonly name: string; readonly url: string }[];
  readonly excelRows: readonly (readonly (string | number)[])[];
  readonly headers: readonly string[];
  readonly zipFileName: 'self_order_qr_code.zip';
} {
  const tables = input.floors.flatMap((floor) => floor.tables);
  validateQrGenerationTables({
    mode: input.mode,
    modulePosRestaurant: input.modulePosRestaurant,
    tableCount: tables.length,
  });
  if (input.modulePosRestaurant) {
    const qrImages = tables.map((table) => ({
      name: `${table.floorName} - ${table.tableNumber}`,
      url: decodeUrl(input.getUrl(table.id)),
    }));
    const excelRows = tables.map((table) => [
      input.configName,
      table.floorName,
      table.tableNumber,
      decodeUrl(input.getUrl(table.id)),
    ]);
    return {
      qrImages,
      excelRows,
      headers: ['Pos config', 'Floor', 'Table id', 'Url shortened'],
      zipFileName: 'self_order_qr_code.zip',
    };
  }
  const url = decodeUrl(input.getUrl());
  return {
    qrImages: [{ name: 'generic', url }],
    excelRows: [[input.configName, url]],
    headers: ['Pos config', 'Url shortened'],
    zipFileName: 'self_order_qr_code.zip',
  };
}

/** `generate_qr_codes_page` report data (:172-205). */
export function buildQrCodesPageData(input: {
  readonly mode: SelfOrderingMode;
  readonly serviceMode: SelfOrderingServiceMode;
  readonly modulePosRestaurant: boolean;
  readonly configName: string;
  readonly floors: readonly QrFloorInfo[];
  readonly getUrl: (tableId?: number) => string;
}) {
  const tables = input.floors.flatMap((floor) => floor.tables);
  let name = '';
  let url = decodeUrl(input.getUrl());
  if (input.mode === 'mobile' && input.modulePosRestaurant) {
    if (tables.length === 0) {
      throw new SelfOrderValidationError(
        'In Self-Order mode, you must have at least one table to generate QR codes',
      );
    }
    if (input.serviceMode === 'table') {
      url = decodeUrl(input.getUrl(tables[0]!.id));
      name = String(tables[0]!.tableNumber);
    }
  }
  const qrData = buildQrCodeData({
    mode: input.mode,
    modulePosRestaurant: input.modulePosRestaurant,
    serviceMode: input.serviceMode,
    floors: input.floors.map((floor) => ({
      name: floor.name,
      tables: floor.tables.map((table) => ({
        id: table.id,
        identifier: table.identifier,
        name: table.tableNumber,
        active: table.active,
      })),
    })),
    getUrl: input.getUrl,
  });
  return {
    pos_name: input.configName,
    floors: qrData.map((floor) => ({
      name: floor.name,
      type: floor.type,
      table_rows: splitEvery(3, floor.tables),
    })),
    table_mode: Boolean(input.mode && input.modulePosRestaurant && input.serviceMode === 'table'),
    self_order: input.mode === 'mobile',
    table_example: { name, decoded_url: url || '' },
  };
}
