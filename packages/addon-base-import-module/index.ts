// Public entry point: pure ports of Odoo 20 base_import_module behavior
// (archive validation, manifest parsing decisions, dependency checks, import
// modes, asset and attachment naming, cloc exclusions, imported-module
// registry and translation helpers). Implementation lives in lib/ and is
// private (packages/README.md). The zip/filesystem I/O, the ORM writes, the
// controllers and the app-store calls are not ported;
// docs/diff/base-import-module.md maps every method to ported, gap or out of
// scope.

export { AccessError, checkImportModuleAccess, UserError } from './lib/errors';

export { adaptVersion, isValidModuleName, manifestVersion } from './lib/version';

export { topologicalSort } from './lib/topological-sort';

export { basename, splitext } from './lib/python-path';

export type { ManifestEntry, ModuleManifest } from './lib/manifest';
export {
  archiveModuleName,
  dataFilesToLoad,
  findManifestEntries,
  importableDataFiles,
  isSupportedDataFile,
  MANIFEST_NAMES,
  manifestDependencies,
  SUPPORTED_DATA_EXTENSIONS,
} from './lib/manifest';

export type { ArchiveEntry, ArchiveImportPlan } from './lib/archive';
export {
  checkArchiveFileSizes,
  MAX_FILE_SIZE,
  missingManifestMessage,
  moduleDataFiles,
  moduleDependencies,
  moduleImportErrorMessage,
  modulesWithoutManifest,
  planArchiveImport,
  shouldExtractArchiveEntry,
} from './lib/archive';

export type { DependencyResolution } from './lib/dependencies';
export { missingDependenciesSummary, resolveMissingDependencies } from './lib/dependencies';

export type {
  DataFileEntry,
  ModuleImportMode,
  ModuleImportValueOptions,
  ModuleImportValues,
} from './lib/import-module';
export {
  checkNewModuleInstallable,
  dataFileLoadEntries,
  fileNoupdate,
  kindOfFiles,
  moduleIconPath,
  moduleIconUrl,
  moduleImportMode,
  moduleImportValues,
  STUDIO_REQUIRED_MESSAGE,
  unknownDependencies,
  unknownDependenciesMessage,
  unmetDependencies,
} from './lib/import-module';

export type { AssetCommand, AssetRecordValues } from './lib/assets';
export {
  APPEND_DIRECTIVE,
  assetRecordName,
  assetXmlId,
  DIRECTIVES_WITH_TARGET,
  isWildcardGlob,
  manifestAssetValues,
  moduleAssetValues,
  normalizeAssetPath,
  processAssetCommand,
  wildcardAssetMessage,
} from './lib/assets';

export type { AttachmentValues } from './lib/attachments';
export {
  attachmentXmlId,
  clocExcludeAttachmentXmlId,
  clocExcludeXmlId,
  isTranslationPoFile,
  poLanguage,
  staticAttachmentValues,
  staticFileUrl,
  translationAttachmentValues,
  translationAttachmentXmlId,
} from './lib/attachments';

export type { ModuleTypeCondition } from './lib/domain';
export { domainAsksForIndustries } from './lib/domain';

export { isStudioContext, isStudioCustom } from './lib/studio';

export type { ModuleStateRef, ModuleVersionPlan, VersionModuleRef } from './lib/imported-modules';
export {
  importedModuleNames,
  installedVersionPlan,
  modulesToDeleteOnUninstall,
  modulesToLoadDomain,
  splitImportedModules,
} from './lib/imported-modules';

export type {
  TranslationExtractionMethod,
  TranslationRow,
  WebclientTranslations,
} from './lib/translations';
export {
  defaultTranslationLang,
  getBaseLangs,
  isJavascriptTranslation,
  JAVASCRIPT_TRANSLATION_COMMENT,
  resourceAttachmentPatterns,
  translationDisplayPath,
  translationExtractionMethod,
  webclientTranslationMessages,
} from './lib/translations';

export type { ImportModuleUrlAction, ModuleOpenAction } from './lib/module-actions';
export { importModuleUrlAction, moduleOpenAction } from './lib/module-actions';
