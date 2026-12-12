# Folio

A free online library of public-domain classics with a fast, distraction-free reader.
Static site on GitHub Pages, rebuilt by GitHub Actions. No server, no database, no accounts.

**Live:** https://phantomzero-x.github.io/folio/

## What it does

- Home with most-read books, subjects, recently added and popular authors
- Browse all books, by subject and by author (paginated, static, SEO-friendly)
- Instant client-side search over a compact JSON index, plus an optional "Find more" search on Open Library
- Book pages with cover, author, summary, contents, reading time, related books, download links and a colophon
- Reader: one static HTML page per chapter, themes (auto/light/sepia/dark), text size, serif/sans, line width,
  ← → keys and swipe to turn chapters, progress bar, contents drawer
- Personal shelf, reading progress, "continue reading" and bookmarks, saved in `localStorage` (with a JSON backup download)
- SEO: per-page titles/descriptions/canonicals, Open Graph, JSON-LD (`WebSite`, `Book`, `Chapter`, `Person`, `ItemList`,
  `BreadcrumbList`), split sitemaps, robots.txt, 404 page, generated `og.png`

## How the build works

```
npm run fetch   # scripts/catalog.mjs + scripts/books.mjs  -> data/, public/covers, public/data
npm run build   # next build (static export) + scripts/postbuild.mjs -> out/
```

1. **Catalog** (`scripts/catalog.mjs`): downloads Project Gutenberg's official offline catalog feed
   (`cache/epub/feeds/rdf-files.tar.bz2`, ~125 MB, cached 6 days), keeps English texts that are public domain in the USA,
   ranks by 30-day downloads, drops duplicates and reference works, picks the top `bookCount`.
2. **Books** (`scripts/books.mjs` + `scripts/process.mjs`): downloads each book's HTML edition and cover from
   `gutenberg.org/cache/epub/<id>/` one request at a time with a 1 s pause and an identifying User-Agent, only when new or
   changed (and older than 30 days). Stops all fetching on HTTP 403/429. Then sanitizes (allowlist, no scripts/styles/
   inline CSS, images become captions), removes the Project Gutenberg header/footer/license and any remaining references,
   splits into chapters and rewrites internal links across chapter pages.
3. **Site** (`next build`): Next.js static export of the app pages.
4. **Reader pages** (`scripts/postbuild.mjs`): writes `/read/<id>/<n>/` as plain HTML (no React; keeps the artifact small
   and the build fast), plus sitemaps and robots.txt.

All generated data (`.cache/`, `data/`, `public/covers/`, `public/data/`, `out/`) is gitignored; the repo is text only.

## Configuration

`site.config.json`: `name`, `tagline`, `description`, `repoUrl`, `bookCount` (default 400), `perPage`.
Env overrides: `BOOK_COUNT`, `NEXT_PUBLIC_SITE_NAME`, `FETCH_DELAY_MS`, `MAX_FETCH_MINUTES`, `REFRESH_DAYS`.
The Actions workflow also takes a `book_count` input on manual runs.

Size guide (measured on the top 100: 88 MB of source HTML became a 146 MB site, ~1.66x): 400 books ≈ 290 MB source ≈ 480 MB
site; 500 ≈ 660 MB; 750+ risks GitHub Pages' 1 GB limit. The workflow fails the build above 950 MB.

## Local development

```
npm ci
BOOK_COUNT=20 npm run fetch      # small test library
NEXT_PUBLIC_BASE_PATH=/folio npm run build
npx serve out                     # or any static server; open /folio/ under a parent dir
```

## Deploying

Push to `main`. `.github/workflows/deploy.yml` builds and deploys to Pages (Settings → Pages → Source: GitHub Actions).
It also runs twice a week (keeps the Actions cache warm; GitHub evicts caches unused for 7 days) and on manual dispatch,
and makes a small heartbeat commit about once a week so GitHub doesn't disable the schedule.
The first run downloads every book (~2 s per request, so ~25 min for 400 books); later runs take a few minutes.

## Sources and licensing

Texts and catalog data: [Project Gutenberg](https://www.gutenberg.org/). Following their
[license page](https://www.gutenberg.org/policy/license.html), the Project Gutenberg license and all references to it are
removed from the texts we publish; the source is credited in each book's colophon and on the About page. Folio is not
affiliated with Project Gutenberg. Only works marked "Public domain in the USA" are included.

Code: MIT.
