// blog_post controller: next post selection and redirects.
// Source: odoo-old/addons/website_blog/controllers/main.py :282-334
// (pinned 20.0 checkout, commit 67611077d3ee).

export interface NextPostInput {
  readonly recommendedNextPostId: number | null;
  readonly recommendedIsPublished: boolean;
  /** website id of the recommended post; null is Odoo's False. */
  readonly recommendedWebsiteId: number | null;
  readonly currentWebsiteId: number;
  /** all posts of the blog, in search order. */
  readonly allPostIds: readonly number[];
  readonly currentPostId: number;
}

export interface NextPostResult {
  readonly nextPostId: number | null;
  readonly isRecommended: boolean;
}

/**
 * `blog_post` next post (:307-324): a recommended post is kept only when it
 * is published and belongs to this website (or no website); otherwise the
 * next post of the list wraps around, and stays empty with a single post.
 */
export function selectNextPost(input: NextPostInput): NextPostResult {
  const recommendedValid =
    input.recommendedNextPostId !== null &&
    input.recommendedIsPublished &&
    (input.recommendedWebsiteId === null || input.recommendedWebsiteId === input.currentWebsiteId);
  if (recommendedValid) {
    return { nextPostId: input.recommendedNextPostId, isRecommended: true };
  }
  const index = input.allPostIds.indexOf(input.currentPostId);
  const count = input.allPostIds.length;
  if (count <= 1 || index === -1) {
    return { nextPostId: null, isRecommended: false };
  }
  return { nextPostId: input.allPostIds[(index + 1) % count] ?? null, isRecommended: false };
}

export type BlogPostRedirect =
  | { readonly url: string; readonly code: 301 }
  | { readonly url: string; readonly code: 302 };

/**
 * `blog_post` redirects (:293-305): the URL blog must own the post (301),
 * and the post must be visible in the searched list (302 to the blog).
 */
export function planBlogPostRedirect(input: {
  readonly requestBlogId: number;
  readonly postBlogId: number;
  readonly blogSlug: string;
  readonly postSlug: string;
  readonly postInAllPosts: boolean;
}): BlogPostRedirect | null {
  if (input.postBlogId !== input.requestBlogId) {
    return { url: `/blog/${input.blogSlug}/${input.postSlug}`, code: 301 };
  }
  if (!input.postInAllPosts) {
    return { url: `/blog/${input.blogSlug}`, code: 302 };
  }
  return null;
}
