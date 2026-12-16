// Pure ports of the project_sms stage-change SMS decisions.
// Source: odoo-old/addons/project_sms/models/ (pinned 67611077d3ee):
//   project_project.py: _send_sms :10-16, create :18-22, write :24-27
//   project_task.py:    _send_sms :10-16, create :18-22, write :24-29
// The SMS itself (_message_sms_with_template: template rendering, recipients,
// notification and send) stays in the caller, as does the ORM wiring. The
// sms_template_id field declarations (project_stage.py:10-12,
// project_task_type.py:10-12) are schema, not behavior.

export interface StageSmsRecord {
  readonly id: bigint;
  /** partner_id; null when the record has none (Odoo False). */
  readonly partnerId: bigint | null;
  /** stage_id; null when the record has no stage. */
  readonly stageId: bigint | null;
  /** stage_id.sms_template_id; null when the stage sets no template. */
  readonly stageSmsTemplateId: bigint | null;
}

export interface TaskStageSmsRecord extends StageSmsRecord {
  /** project.task.is_template (project_task.py:12). */
  readonly isTemplate: boolean;
}

export interface StageSmsPlan {
  readonly recordId: bigint;
  readonly templateId: bigint;
  /** `partner_ids=partner_id.ids`: a one-element list. */
  readonly partnerIds: readonly bigint[];
}

function planStageSms(records: readonly StageSmsRecord[]): StageSmsPlan[] {
  return records
    .filter(
      (record) =>
        record.partnerId !== null && record.stageId !== null && record.stageSmsTemplateId !== null,
    )
    .map((record) => ({
      recordId: record.id,
      templateId: record.stageSmsTemplateId as bigint,
      partnerIds: [record.partnerId as bigint],
    }));
}

/**
 * `project.project._send_sms` (project_project.py:10-16): a project with a
 * partner, a stage and a stage template sends the template to its partner.
 * Odoo loops over `self.sudo()` and sends through `with_env(self.env)`.
 */
export function planProjectStageSms(records: readonly StageSmsRecord[]): StageSmsPlan[] {
  return planStageSms(records);
}

/**
 * `project.task._send_sms` (project_task.py:10-16): as for projects, and a
 * task template is skipped (`not task.is_template` :12). The write path calls
 * it with sudo (`self.sudo()._send_sms()`, :29); that is access, not decision.
 */
export function planTaskStageSms(records: readonly TaskStageSmsRecord[]): StageSmsPlan[] {
  return planStageSms(records.filter((record) => !record.isTemplate));
}

/**
 * `write` (project_project.py:24-27, project_task.py:24-29): the SMS runs only
 * when `stage_id` is among the written values, whatever the new value is.
 */
export function shouldSendSmsOnStageWrite(vals: Readonly<Record<string, unknown>>): boolean {
  return Object.hasOwn(vals, 'stage_id');
}
