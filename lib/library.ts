// Build-time access to data/library.json (written by scripts/books.mjs).
import fs from "node:fs";
import path from "node:path";

export interface Author {
  name: string;
  slug: string;
  birth: number | null;
  death: number | null;
}
export interface Chapter {
  t: string;
  w: number;
}
export interface Book {
  id: number;
  slug: string;
  title: string;
  authors: Author[];
  downloads: number;
  issued: string;
  subjects: string[];
  categories: string[];
  summary: string;
  excerpt: string;
  readingEase: string;
  words: number;
  cover: boolean;
  chapters: Chapter[];
  rank: number;
}
export interface Category {
  name: string;
  slug: string;
  books: Book[];
}
export interface AuthorEntry extends Author {
  books: Book[];
  downloads: number;
}

let cache: { generatedAt: string; books: Book[] } | null = null;

export function library() {
  if (!cache) {
    const file = path.join(process.cwd(), "data", "library.json");
    if (!fs.existsSync(file)) {
      throw new Error("data/library.json not found. Run `npm run fetch` (or set BOOK_COUNT=20 for a quick test) before building.");
    }
    cache = JSON.parse(fs.readFileSync(file, "utf8"));
  }
  return cache!;
}

export const books = () => library().books;
export const getBook = (id: number | string) => books().find((b) => b.id === Number(id));

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** Display name for Gutenberg's "Category: X" shelves. */
const prettyCategory = (c: string) => c.replace(/^History - /, "History: ").replace(/\s*\/\s*/g, " / ");

let catCache: Category[] | null = null;
export function categories(): Category[] {
  if (catCache) return catCache;
  const map = new Map<string, Category>();
  for (const b of books()) {
    for (const c of b.categories) {
      const name = prettyCategory(c);
      const s = slug(name);
      if (!map.has(s)) map.set(s, { name, slug: s, books: [] });
      map.get(s)!.books.push(b);
    }
  }
  catCache = [...map.values()].sort((a, b) => b.books.length - a.books.length || a.name.localeCompare(b.name));
  return catCache;
}
export const getCategory = (s: string) => categories().find((c) => c.slug === s);
export const categorySlug = (c: string) => slug(prettyCategory(c));
export const categoryName = prettyCategory;

let authorCache: AuthorEntry[] | null = null;
export function authors(): AuthorEntry[] {
  if (authorCache) return authorCache;
  const map = new Map<string, AuthorEntry>();
  for (const b of books()) {
    for (const a of b.authors) {
      if (!map.has(a.slug)) map.set(a.slug, { ...a, books: [], downloads: 0 });
      const e = map.get(a.slug)!;
      e.books.push(b);
      e.downloads += b.downloads;
    }
  }
  authorCache = [...map.values()].sort((a, b) => b.downloads - a.downloads);
  return authorCache;
}
export const getAuthor = (s: string) => authors().find((a) => a.slug === s);

export function recentlyAdded(n: number): Book[] {
  return [...books()].sort((a, b) => (b.issued || "").localeCompare(a.issued || "") || a.rank - b.rank).slice(0, n);
}

export function pageCount(total: number, per: number) {
  return Math.max(1, Math.ceil(total / per));
}

export const authorLine = (b: Book) => b.authors.map((a) => a.name).join(", ") || "Anonymous";
export const minutes = (words: number) => Math.max(1, Math.round(words / 250));
export function readingTime(words: number) {
  const m = minutes(words);
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 6) / 10;
  return `${h} h`;
}
export const lifespan = (a: Author) => (a.birth || a.death ? `${fmtYear(a.birth)}–${fmtYear(a.death)}` : "");
const fmtYear = (y: number | null) => (y == null ? "?" : y < 0 ? `${-y} BC` : String(y));

export function describe(b: Book, max = 158) {
  const s = (b.summary || b.excerpt || `${b.title} by ${authorLine(b)}. Read free online.`).replace(/\s+/g, " ");
  return s.length > max ? `${s.slice(0, max - 1).replace(/\s+\S*$/, "")}…` : s;
}
