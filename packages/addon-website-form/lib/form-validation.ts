// Pure port of the file-upload validation of the website form.
// Source: odoo-old/addons/website/static/src/snippets/s_website_form/form.js
// isFileInputValid :818-892. The DOM, the inline error rendering and the
// translation helper stay in the caller; the English source strings are used.

export interface FileInfo {
  name: string;
  size: number;
  type: string;
}

export interface FileInputValidation {
  files: readonly FileInfo[];
  /** inputEl.dataset.maxFilesNumber, a data attribute. */
  maxFilesNumber?: string | number | null;
  /** inputEl.dataset.maxFileSize, in megabytes. */
  maxFileSize?: string | number | null;
  /** inputEl.accept, comma separated. */
  accept?: string | null;
}

export type FileInputValidationResult = { valid: true } | { valid: false; message: string };

/** The labels of the file types offered by the form builder (form.js:861-867). */
export const MIME_TYPE_LABELS: Readonly<Record<string, string>> = {
  'image/*': 'Image files',
  'application/pdf': 'PDF files',
  'application/*': 'Document files',
  'video/*': 'Video files',
  'audio/*': 'Audio files',
};

const BYTES_IN_MEGABYTE = 1_000_000;

/**
 * isFileInputValid (form.js:818-892): checks the file count, each file size and
 * the accepted mime types, returning the first inline error message.
 */
export function validateFileInput(input: FileInputValidation): FileInputValidationResult {
  const maxFilesNumber = input.maxFilesNumber;
  if (maxFilesNumber && input.files.length > Number(maxFilesNumber)) {
    return {
      valid: false,
      message: 'You have uploaded too many files(Maximum ' + maxFilesNumber + ' files).',
    };
  }

  const maxFileSize = input.maxFileSize;
  if (maxFileSize) {
    for (const file of input.files) {
      if (file.size / BYTES_IN_MEGABYTE > Number(maxFileSize)) {
        return {
          valid: false,
          message:
            'Please fill in the form correctly. The file “' +
            file.name +
            '” is too large. (Maximum ' +
            maxFileSize +
            ' MB)',
        };
      }
    }
  }

  const allowedMimetypes = input.accept ? input.accept.split(',') : [];
  if (allowedMimetypes.length > 0) {
    const invalidFiles = input.files
      .map((file) => {
        const mimetype = file.type;
        if (
          mimetype &&
          !allowedMimetypes.includes(mimetype) &&
          !allowedMimetypes.includes(mimetype.split('/')[0] + '/*')
        ) {
          return file.name;
        }
        return null;
      })
      .filter((name): name is string => name !== null);
    if (invalidFiles.length > 0) {
      return {
        valid: false,
        message:
          'The following file(s) have invalid type: ' +
          invalidFiles.join(',') +
          '. Allowed type(s): ' +
          allowedMimetypes.map((mimetype) => MIME_TYPE_LABELS[mimetype]).join(',') +
          '.',
      };
    }
  }
  return { valid: true };
}
