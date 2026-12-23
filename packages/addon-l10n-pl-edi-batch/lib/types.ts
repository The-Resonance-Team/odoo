// Plain-data shapes standing in for the Odoo records of l10n_pl_edi_batch.
// Only the fields the pure decisions read are modelled; the ORM itself stays
// out of scope (docs/diff/l10n-pl-edi-batch.md).

import type { BatchKind, BatchState } from './constants';

/** The `status` object KSeF returns for an export (batch_download.py:122-131). */
export interface KsefStatus {
  readonly code?: number | null;
  readonly description?: string | null;
  readonly details?: readonly string[] | null;
}

/** One part listed in the export `package` (ksef_api_service.py:70-86). */
export interface KsefPackagePart {
  readonly partName?: string;
  readonly ordinalNumber?: number;
  readonly url?: string;
  readonly method?: string | null;
}

/** The `package` object KSeF returns for an export (batch_download.py:153-189). */
export interface KsefPackage {
  readonly parts?: readonly KsefPackagePart[];
  readonly isTruncated?: boolean;
  readonly permanentStorageHwmDate?: string | null;
  readonly lastPermanentStorageDate?: string | null;
  readonly invoiceCount?: number;
}

/** The JSON `content` field of a batch. */
export interface BatchContent {
  readonly status?: KsefStatus | null;
  readonly package?: KsefPackage | null;
  readonly packageExpirationDate?: string | null;
  readonly [key: string]: unknown;
}

/** A batch part, as the state and download decisions read it. */
export interface BatchPartSnapshot {
  readonly id?: number;
  readonly partNumber: number;
  readonly partName?: string;
  /** `bool(part.decrypted_file)`, read with `bin_size=True`. */
  readonly decrypted: boolean;
}

/** A batch, as the decisions read it. */
export interface BatchSnapshot {
  readonly id: number;
  readonly companyId?: number;
  readonly kind: BatchKind;
  readonly state: BatchState;
  readonly dateFrom: Date;
  readonly dateTo: Date;
  readonly createDate: Date;
  readonly content: BatchContent | null;
  readonly retryCount?: number;
  readonly writeDate?: Date;
  readonly parts?: readonly BatchPartSnapshot[];
}

/** A vendor bill, reduced to the KSeF fields the batch import matches on. */
export interface BillSnapshot {
  readonly id: number;
  readonly ksefNumber: string;
  readonly companyId: number;
  readonly moveType: string;
  readonly status?: string | null;
}
