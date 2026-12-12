import config from "@/site.config.json";

export const SITE_NAME: string = process.env.NEXT_PUBLIC_SITE_NAME || config.name;
export const SITE_TAGLINE: string = config.tagline;
export const SITE_DESCRIPTION: string = config.description;
export const REPO_URL: string = config.repoUrl;
export const PER_PAGE: number = config.perPage;

export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

/** Public site root including the base path, without a trailing slash. */
export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/+$/, "");
  return `http://localhost:3000${BASE_PATH}`;
}

/** Absolute URL for a site path. Always ends with "/" (trailingSlash). */
export function abs(path: string): string {
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${siteUrl()}${p.endsWith("/") ? p : `${p}/`}`;
}

/** Path for static files (fetch()/img don't add basePath). */
export const asset = (path: string) => `${BASE_PATH}${path}`;

export const OG_IMAGE = { url: `${siteUrl()}/og.png`, width: 1200, height: 630 };

/** localStorage keys, shared with public/reader/reader.js. */
export const STORE = {
  progress: "folio:progress",
  shelf: "folio:shelf",
  bookmarks: "folio:bookmarks",
  prefs: "folio:prefs",
} as const;
