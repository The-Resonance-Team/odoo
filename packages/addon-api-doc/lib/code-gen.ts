// Port of Odoo 20 api_doc's static/src/utils/doc_code_gen.js: the request code
// samples shown for each language.

export const LANGUAGES = {
  json: 'json',
  javascript: 'javascript',
  python: 'python',
  cURL: 'bash',
} as const;

export type Language = keyof typeof LANGUAGES;

export interface RequestCodeInput {
  language: string;
  url: string;
  requestObj: unknown;
}

/** Port of the private noQuotesStringify: JSON with unquoted object keys. */
export function noQuotesStringify(obj: unknown): string {
  const json = JSON.stringify(obj, null, 4) as string;
  return json.replace(/^[\t ]*"[^:\n\r]+(?<!\\)":/gm, (match) => match.replaceAll('"', ''));
}

/** Port of createRequestCode; an unknown language returns undefined, as Odoo does. */
export function createRequestCode({
  language,
  url,
  requestObj,
}: RequestCodeInput): string | undefined {
  if (LANGUAGES[language as Language] === LANGUAGES.json) {
    // Display the domain inline.
    const replacer = (key: string, value: unknown): unknown => {
      if (key === 'domain' && Array.isArray(value)) {
        return { __inline_json__: JSON.stringify(value) };
      }
      return value;
    };
    const json = JSON.stringify(requestObj, replacer, 4) as string;
    return json.replace(/{\s*"__inline_json__":\s*"(.+?)"\s*}/g, (_match, inline: string) =>
      JSON.parse(`"${inline}"`),
    );
  }
  if (LANGUAGES[language as Language] === LANGUAGES.javascript) {
    const objStr = noQuotesStringify(requestObj).replace(/\n/gm, '\n    ');
    return `(async () => {
    // You MUST store this key securely. Place it in an
    // environment variable or in in a file outside of
    // git (e.g. your home directory).
    const apiKey = "YOUR_API_KEY";

    const request = {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": "Bearer " + apiKey,
            // "X-Odoo-Database": "...",
        },
        body: JSON.stringify(${objStr}),
    };

    const response = await fetch("${url}", request);
    if (response.ok) {
        const data = await response.json();
        console.log(data)
    } else {
        // Handle errors
    }
})();`;
  }
  if (LANGUAGES[language as Language] === LANGUAGES.cURL) {
    const objStr = JSON.stringify(requestObj);
    return `curl '${url}'\\
  -X POST \\
  --oauth2-bearer YOUR_API_KEY \\
# -H "X-Odoo-Database: ..." \\
  -H "Content-Type: application/json" \\
  -d '${objStr}'
`;
  }
  if (LANGUAGES[language as Language] === LANGUAGES.python) {
    const objStr = JSON.stringify(requestObj, null, 4)
      .replace(/\bnull\b/g, 'None')
      .replaceAll('\n', '\n    ')
      .trim();
    return `# You MUST store this key securely. Place it in an
# environment variable or in in a file outside of
# git (e.g. your home directory).
api_key = "YOUR_API_KEY"

import requests
response = requests.post(
    "${url}",
    headers={
        "Authorization": f"Bearer {api_key}",
        # "X-Odoo-Database": "...",
    },
    json=${objStr},
)
response.raise_for_status()
data = response.json()
print(data)
`;
  }
  return undefined;
}
