// website model extensions.
// Source: odoo-old/addons/website_blog/models/website.py :7-46
// (pinned 20.0 checkout, commit 67611077d3ee).

export interface SuggestedController {
  readonly label: string;
  readonly url: string;
  readonly module: string;
}

/** `get_suggested_controllers` (:10-13): append the Blog controller. */
export function getSuggestedControllers(
  base: readonly SuggestedController[],
): SuggestedController[] {
  return [...base, { label: 'Blog', url: '/blog', module: 'website_blog' }];
}

export interface SearchScope {
  readonly label: string;
  readonly url: string;
}

/** `_get_search_scopes` (:36-40): add the blogs scope. */
export function getSearchScopes(
  base: Readonly<Record<string, SearchScope>>,
): Record<string, SearchScope> {
  return { ...base, blogs: { label: 'Blogs', url: '/blog' } };
}

/** `_search_get_details` (:42-46): append the blog.post detail for blog types. */
export function appendBlogSearchDetail<T>(
  searchType: string,
  details: readonly T[],
  blogPostDetail: T,
): T[] {
  const result = [...details];
  if (searchType === 'blogs' || searchType === 'blog_post' || searchType === 'all') {
    result.push(blogPostDetail);
  }
  return result;
}

export interface BlogMenuSource {
  readonly name: string;
  readonly sequence: number;
}

/** `configurator_set_menu_links` blog create values (:19-22). */
export function buildBlogCreateValues(
  blog: BlogMenuSource,
  websiteId: number,
): {
  name: string;
  website_id: number;
} {
  return { name: blog.name, website_id: websiteId };
}

/** `configurator_set_menu_links` menu values (:23-29). */
export function buildBlogMenuValues(
  blogId: number,
  blog: BlogMenuSource,
  input: { readonly websiteId: number; readonly parentId: number },
): { name: string; url: string; sequence: number; parent_id: number; website_id: number } {
  return {
    name: blog.name,
    url: `/blog/${blogId}`,
    sequence: blog.sequence,
    parent_id: input.parentId,
    website_id: input.websiteId,
  };
}

export type ConfiguratorMenuStep =
  | { readonly action: 'write'; readonly menuId: number; readonly blog: BlogMenuSource }
  | { readonly action: 'create'; readonly blog: BlogMenuSource };

/**
 * `configurator_set_menu_links` (:15-34) as a plan: each blog is created,
 * the first one rewrites the existing '/blog' menu and the others get a new
 * menu. The created blog id is only known at write time, so the caller builds
 * the menu values with buildBlogMenuValues.
 */
export function planConfiguratorMenuLinks(
  blogs: readonly BlogMenuSource[],
  input: { readonly existingBlogMenuId: number },
): ConfiguratorMenuStep[] {
  return blogs.map((blog, index) =>
    index === 0
      ? { action: 'write', menuId: input.existingBlogMenuId, blog }
      : { action: 'create', blog },
  );
}
