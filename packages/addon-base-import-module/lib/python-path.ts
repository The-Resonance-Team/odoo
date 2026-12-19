/**
 * Python `posixpath` helpers.
 *
 * Odoo runs on POSIX here, so `os.path` is `posixpath`
 * (odoo/modules/module.py and addons/base_import_module/models/ir_module.py
 * use `os.path.splitext`, `os.path.split` and `os.sep`).
 */

/**
 * Port of `posixpath.splitext`: the extension is the last dot after the last
 * slash, and a name made only of leading dots has no extension.
 */
export function splitext(path: string): [string, string] {
  const sepIndex = path.lastIndexOf('/') + 1;
  const dotIndex = path.lastIndexOf('.');
  if (dotIndex > sepIndex) {
    for (let index = sepIndex; index < dotIndex; index += 1) {
      if (path[index] !== '.') {
        return [path.slice(0, dotIndex), path.slice(dotIndex)];
      }
    }
  }
  return [path, ''];
}

/** Port of `posixpath.basename`: trailing slashes are ignored. */
export function basename(path: string): string {
  const trimmed = path.replace(/\/+$/, '');
  const index = trimmed.lastIndexOf('/');
  return index === -1 ? trimmed : trimmed.slice(index + 1);
}
