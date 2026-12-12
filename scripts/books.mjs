// Step 2: fetch each selected book's HTML edition + cover (politely, cached),
// clean and split it into chapters, and write the data the site is built from.
//
// Network etiquette (gutenberg.org/policy/robot_access.html): only files under
// /cache/epub/ named by the official catalog, one request at a time, a pause
// between requests, an identifying User-Agent, and nothing re-downloaded unless
// the catalog says the file changed (and our copy is older than REFRESH_DAYS).
// A 403/429 stops all fetching immediately; the build continues from cache.
//
// Outputs (all gitignored, regenerated each build):
//   data/library.json        metadata + chapter lists for the Next.js pages
//   data/text/<id>.json      cleaned chapter HTML for the reader page generator
//   public/covers/<id>.jpg   cover images
//   public/data/search.json  compact client-side search index
//   public/data/toc/<id>.json chapter list for the reader's contents drawer

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { CACHE_DIR, DATA_DIR, ROOT, download, readJson, sleep, slugify } from "./lib.mjs";
import { processBook } from "./process.mjs";

const DELAY_MS = Number(process.env.FETCH_DELAY_MS || 1000);
const REFRESH_DAYS = Number(process.env.REFRESH_DAYS || 30);
const BUDGET_MIN = Number(process.env.MAX_FETCH_MINUTES || 70);
const MIN_WORDS = 1500;

const HTML_DIR = path.join(CACHE_DIR, "html");
const COVER_DIR = path.join(CACHE_DIR, "covers");
const MANIFEST = path.join(CACHE_DIR, "manifest.json");
const PUBLIC = path.join(ROOT, "public");
const PROC_DIR = path.join(CACHE_DIR, "processed");
// Processed output is cached until the source file or the processor code changes.
const PROC_VERSION = crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, "scripts", "process.mjs"))).digest("hex").slice(0, 12);

const base = (id) => `https://www.gutenberg.org/cache/epub/${id}/pg${id}`;

async function main() {
  const t0 = Date.now();
  const catalog = readJson(path.join(DATA_DIR, "catalog.json"));
  if (!catalog) throw new Error("data/catalog.json missing: run scripts/catalog.mjs first");
  const manifest = readJson(MANIFEST, {});
  for (const d of [HTML_DIR, COVER_DIR, PROC_DIR, path.join(DATA_DIR, "text"), path.join(PUBLIC, "covers"), path.join(PUBLIC, "data", "toc")]) {
    fs.mkdirSync(d, { recursive: true });
  }
  // fresh outputs each run (books can drop out of the top N)
  for (const d of [path.join(DATA_DIR, "text"), path.join(PUBLIC, "covers"), path.join(PUBLIC, "data", "toc")]) {
    for (const f of fs.readdirSync(d)) fs.rmSync(path.join(d, f));
  }

  let fetched = 0;
  let stopFetching = false;
  let lastRequest = 0;
  const polite = async (fn) => {
    const wait = lastRequest + DELAY_MS - Date.now();
    if (wait > 0) await sleep(wait);
    try {
      return await fn();
    } finally {
      lastRequest = Date.now();
    }
  };
  const canFetch = () => !stopFetching && (Date.now() - t0) / 60_000 < BUDGET_MIN;

  const library = [];
  const failures = [];
  for (const [i, b] of catalog.books.entries()) {
    const htmlFile = path.join(HTML_DIR, `${b.id}.html`);
    const coverFile = path.join(COVER_DIR, `${b.id}.jpg`);
    const m = manifest[b.id] || {};
    const have = fs.existsSync(htmlFile);
    const stale = have && m.modified !== b.htmlModified && Date.now() - (m.fetchedAt || 0) > REFRESH_DAYS * 86_400_000;

    if ((!have || stale) && canFetch()) {
      try {
        const ok = await polite(() => download(`${base(b.id)}-images.html`, htmlFile));
        if (ok) {
          manifest[b.id] = { modified: b.htmlModified, fetchedAt: Date.now() };
          fetched++;
        }
      } catch (e) {
        failures.push(`${b.id}: ${e.message}`);
        if (e.fatal) stopFetching = true;
      }
    }
    if (b.hasCover && !fs.existsSync(coverFile) && canFetch()) {
      try {
        await polite(() => download(`${base(b.id)}.cover.medium.jpg`, coverFile));
      } catch (e) {
        failures.push(`${b.id} cover: ${e.message}`);
        if (e.fatal) stopFetching = true;
      }
    }
    if ((i + 1) % 25 === 0) {
      fs.writeFileSync(MANIFEST, JSON.stringify(manifest));
      console.log(`books: ${i + 1}/${catalog.books.length} (${fetched} downloaded, ${((Date.now() - t0) / 60_000).toFixed(1)} min)`);
    }
    if (!fs.existsSync(htmlFile)) continue;

    let res;
    const procFile = path.join(PROC_DIR, `${b.id}.json`);
    const key = `${PROC_VERSION}:${fs.statSync(htmlFile).mtimeMs}:${b.title}`;
    const cached = readJson(procFile);
    if (cached && cached.key === key) res = cached.res;
    else {
      try {
        res = processBook(fs.readFileSync(htmlFile, "utf8"), { title: b.title });
        fs.writeFileSync(procFile, JSON.stringify({ key, res }));
      } catch (e) {
        failures.push(`${b.id}: process failed: ${e.message}`);
        continue;
      }
    }
    if (res.words < MIN_WORDS || !res.sections.length) {
      failures.push(`${b.id}: too short after cleaning (${res.words} words)`);
      continue;
    }
    fs.writeFileSync(path.join(DATA_DIR, "text", `${b.id}.json`), JSON.stringify(res.sections));
    const cover = fs.existsSync(coverFile);
    if (cover) fs.copyFileSync(coverFile, path.join(PUBLIC, "covers", `${b.id}.jpg`));
    const chapters = res.sections.map((s) => ({ t: s.title, w: s.words }));
    fs.writeFileSync(path.join(PUBLIC, "data", "toc", `${b.id}.json`), JSON.stringify(chapters.map((c) => c.t)));
    library.push({
      id: b.id,
      slug: slugify(b.title).slice(0, 60),
      title: b.title,
      authors: b.authors,
      downloads: b.downloads,
      issued: b.issued,
      subjects: b.subjects,
      categories: b.categories,
      summary: b.summary,
      excerpt: res.excerpt,
      readingEase: b.readingEase,
      words: res.words,
      cover,
      chapters,
      rank: library.length + 1,
    });
  }
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest));

  fs.writeFileSync(path.join(DATA_DIR, "library.json"), JSON.stringify({ generatedAt: new Date().toISOString(), books: library }));
  // Search index: [id, title, authors, categories joined, rank]
  const search = library.map((b) => [b.id, b.title, b.authors.map((a) => a.name).join(", "), b.categories.join(" · "), b.cover ? 1 : 0]);
  fs.writeFileSync(path.join(PUBLIC, "data", "search.json"), JSON.stringify(search));

  console.log(`books: ${library.length} ready, ${fetched} downloaded this run, ${failures.length} issues, ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  if (failures.length) console.log(failures.slice(0, 30).map((f) => `  - ${f}`).join("\n"));
  if (!library.length) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
