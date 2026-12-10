import type { WonStatus } from '@odoo/addon-crm';

/** Read one CRM lead aggregate by id. */
export interface CrmLeadReadInput {
  readonly id: bigint;
  /** Language for translated stage and team names, default en_US. */
  readonly language?: string;
}

/** The lead's crm.stage with its translated name. */
export interface CrmStageRead {
  readonly id: bigint;
  readonly name: string | null;
  readonly sequence: number | null;
  /** Folded stages are hidden in the pipeline (crm.stage.fold). */
  readonly fold: boolean;
  /** crm.stage.is_won; null reads as false. */
  readonly isWon: boolean;
}

/** The lead's crm.team (SalesTeam) with its translated name. */
export interface CrmTeamRead {
  readonly id: bigint;
  readonly name: string | null;
  /** Odoo's active default is true; the rewrite stores a default as NULL. */
  readonly active: boolean;
}

/** The lead probability fields, normalized with addon-crm. */
export interface CrmLeadProbabilityRead {
  /**
   * Stored probability; null is the rewrite's unset Float, which Odoo reads
   * as its default 0.
   */
  readonly probability: number | null;
  /** Stored automated_probability; null is unset. */
  readonly automatedProbability: number | null;
  /** crm.lead._compute_is_automated_probability (addon-crm). */
  readonly isAutomated: boolean;
  /** crm.lead._compute_won_status (addon-crm). */
  readonly wonStatus: WonStatus;
  /** Stored won_status, kept for comparison with the computed one. */
  readonly storedWonStatus: string | null;
}

/** The lead revenue fields, normalized with addon-crm. */
export interface CrmLeadRevenueRead {
  /** Stored expected_revenue as exact DECIMAL text; null is Odoo's unset Monetary. */
  readonly expectedRevenue: string | null;
  /** crm.lead._compute_prorated_revenue (addon-crm). */
  readonly proratedRevenue: number;
  /** Stored prorated_revenue as exact DECIMAL text, kept for comparison. */
  readonly storedProratedRevenue: string | null;
}

/** One CRM lead with its stage, team, probability and expected revenue. */
export interface CrmLeadReadResult {
  readonly id: bigint;
  readonly name: string;
  /** 'lead' or 'opportunity'. */
  readonly type: string;
  /** Odoo's active default is true; the rewrite stores a default as NULL. */
  readonly active: boolean;
  readonly stage: CrmStageRead | null;
  readonly team: CrmTeamRead | null;
  readonly probability: CrmLeadProbabilityRead;
  readonly revenue: CrmLeadRevenueRead;
}
