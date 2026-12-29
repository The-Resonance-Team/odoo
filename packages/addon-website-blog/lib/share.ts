// Social share links of the blog post interaction.
// Source: odoo-old/addons/website_blog/static/src/interactions/website_blog.js
// onShareArticleClick (pinned 20.0 checkout, commit 67611077d3ee).

export type ShareNetwork = 'twitter' | 'facebook' | 'linkedin' | string;

/**
 * The share URL for a network. Twitter embeds the (translated) message; the
 * English source text is used here. Unknown networks (google is selected in
 * the DOM but has no branch) open an empty URL in Odoo too.
 */
export function buildShareUrl(
  network: ShareNetwork,
  input: { readonly articleUrl: string; readonly title: string },
): string {
  switch (network) {
    case 'twitter': {
      const text = `Amazing blog article: ${input.title}! Check it live: ${input.articleUrl}`;
      return `https://twitter.com/intent/tweet?tw_p=tweetbutton&text=${encodeURIComponent(text)}`;
    }
    case 'facebook':
      return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(input.articleUrl)}`;
    case 'linkedin':
      return `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(input.articleUrl)}`;
    default:
      return '';
  }
}
