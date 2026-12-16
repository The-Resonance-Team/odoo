// Public entry point: pure ports of Odoo 20 project_sms. Implementation lives in
// lib/ and is private (packages/README.md). Views, security, the 1.1 migration
// script and ORM/DML are not ported; docs/diff/project-sms.md maps every method
// to ported or out of scope.

export type { StageSmsPlan, StageSmsRecord, TaskStageSmsRecord } from './lib/stage-sms';

export { planProjectStageSms, planTaskStageSms, shouldSendSmsOnStageWrite } from './lib/stage-sms';
