import { compareStrings } from './forum';

export interface ExistingTag {
  readonly id: number;
  readonly name: string;
}

export interface TagWriteValues {
  readonly forumId: number;
  /** Tags already in the forum, as the search by exact name would return them. */
  readonly existingTags: readonly ExistingTag[];
  readonly userKarma: number;
  readonly karmaTagCreate: number;
  /** `user.exists()`; a real user by default. */
  readonly userExists?: boolean;
}

export type TagWriteCommand =
  | { readonly op: 'set'; readonly ids: readonly number[] }
  | { readonly op: 'create'; readonly values: { readonly name: string; readonly forumId: number } };

/**
 * `_tag_to_write_vals` (:348-367). A `_name` token creates the tag when the
 * user has enough karma, an existing name is reused, and a plain token is a
 * tag id. The returned set command leads, like Odoo's `[6, 0, ids]`.
 */
export function tagWriteCommands(tags: string, values: TagWriteValues): TagWriteCommand[] {
  const existingKeep: number[] = [];
  const create: TagWriteCommand[] = [];
  for (const raw of tags.split(',')) {
    const token = raw.trim();
    if (!token) {
      continue;
    }
    if (token.startsWith('_')) {
      const tagName = token.slice(1);
      const existing = values.existingTags.find((tag) => tag.name === tagName);
      if (existing) {
        existingKeep.push(existing.id);
      } else if (
        (values.userExists ?? true) &&
        values.userKarma >= values.karmaTagCreate &&
        tagName
      ) {
        create.push({ op: 'create', values: { name: tagName, forumId: values.forumId } });
      }
    } else {
      existingKeep.push(Number.parseInt(token, 10));
    }
  }
  return [{ op: 'set', ids: existingKeep }, ...create];
}

/** `forum.tag._compute_website_url` (forum_tag.py:74-77). */
export function tagWebsiteUrl(forumSlug: string, tagSlug: string): string {
  return `/forum/${forumSlug}/tag/${tagSlug}/questions`;
}

/** `forum.tag.create` access check (forum_tag.py:79-86). */
export function tagCreateKarmaError(
  isAdmin: boolean,
  userKarma: number,
  karmaTagCreate: number,
): string | null {
  if (!isAdmin && userKarma < karmaTagCreate) {
    return `${karmaTagCreate} karma required to create a new Tag.`;
  }
  return null;
}

/** `_get_tags_first_char` (:369-379): sorted upper-case first letters. */
export function getTagsFirstChar(tagNames: readonly string[]): string[] {
  const chars = new Set<string>();
  for (const name of tagNames) {
    if (name.length) {
      chars.add(name[0]!.toUpperCase());
    }
  }
  return [...chars].sort(compareStrings);
}
