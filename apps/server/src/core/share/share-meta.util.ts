import { htmlEscape } from '../../common/helpers/html-escaper';

const META_TITLE_MAX = 80;
const META_DESCRIPTION_MAX = 160;

export interface LinkPreviewMeta {
  title: string;
  description?: string | null;
  siteName?: string | null;
  url?: string | null;
  imageUrl?: string | null;
  // true for a wide (~1.91:1) image such as a generated card or cover;
  // false for a square logo, which only suits the small "summary" card
  imageIsLarge?: boolean;
  noindex?: boolean;
}

export function truncateTitle(title?: string | null): string {
  const raw = (title ?? 'untitled').trim() || 'untitled';
  return raw.length > META_TITLE_MAX
    ? `${raw.slice(0, META_TITLE_MAX - 3)}…`
    : raw;
}

/**
 * First ~160 characters of the page text, cut at a word boundary.
 */
export function makeDescription(
  text?: string | null,
  max = META_DESCRIPTION_MAX,
): string {
  const clean = (text ?? '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max / 2 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

/**
 * Builds the <head> meta tags for a shared / public-space page.
 * All user-controlled values are HTML-escaped here.
 */
export function buildLinkPreviewTags(meta: LinkPreviewMeta): string {
  const title = htmlEscape(truncateTitle(meta.title));
  const description = meta.description ? htmlEscape(meta.description) : '';
  const tags: string[] = [
    `<meta property="og:title" content="${title}" />`,
    `<meta property="twitter:title" content="${title}" />`,
  ];

  if (meta.siteName) {
    tags.push(
      `<meta property="og:site_name" content="${htmlEscape(meta.siteName)}" />`,
    );
  }
  if (description) {
    tags.push(
      `<meta name="description" content="${description}" />`,
      `<meta property="og:description" content="${description}" />`,
      `<meta property="twitter:description" content="${description}" />`,
    );
  }
  if (meta.url) {
    tags.push(`<meta property="og:url" content="${htmlEscape(meta.url)}" />`);
  }
  tags.push(`<meta property="og:type" content="article" />`);

  if (meta.imageUrl) {
    const image = htmlEscape(meta.imageUrl);
    tags.push(
      `<meta property="og:image" content="${image}" />`,
      `<meta name="twitter:card" content="${meta.imageIsLarge ? 'summary_large_image' : 'summary'}" />`,
      `<meta property="twitter:image" content="${image}" />`,
    );
  } else {
    tags.push(`<meta name="twitter:card" content="summary" />`);
  }

  if (meta.noindex) {
    tags.push(`<meta name="robots" content="noindex" />`);
  }
  return tags.join('\n    ');
}

export function getWorkspaceIconUrl(
  baseUrl: string,
  logo?: string | null,
): string | null {
  if (!logo) return null;
  return `${baseUrl}/api/attachments/img/workspace-icon/${encodeURI(logo)}`;
}
