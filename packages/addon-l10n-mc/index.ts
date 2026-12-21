/**
 * Public Monaco localization entry point: the module declaration and the
 * chart-template decisions. Implementation is private under lib/
 * (packages/README.md).
 */
export { L10N_MC_MODULE } from './lib/module';
export type { L10nMcModule } from './lib/module';
export {
  MC_PARENT_TEMPLATE_CODE,
  MC_TEMPLATE_CODE,
  mcChartTemplateData,
  mcDerefAccountTagsTemplate,
} from './lib/template';
export type { McChartTemplateData } from './lib/template';
