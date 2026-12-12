// Step 1: build the catalog from Project Gutenberg's official offline RDF feed.
//
// Gutenberg asks robots not to crawl gutenberg.org. The machine-readable catalog
// (cache/epub/feeds/rdf-files.tar.bz2) is the sanctioned way to get metadata,
// including 30-day download counts we use to pick the most popular books.
// The tarball is cached (Actions cache) and only re-downloaded when it's older
// than CATALOG_MAX_AGE_DAYS.
//
// Output: data/catalog.json  (selected books, most popular first)

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { CACHE_DIR, DATA_DIR, UA, bookCount, download, decodeEntities, slugify, authorDisplay } from "./lib.mjs";

const FEED = "https://www.gutenberg.org/cache/epub/feeds/rdf-files.tar.bz2";
const MAX_AGE_DAYS = Number(process.env.CATALOG_MAX_AGE_DAYS || 6);
const TARBALL = path.join(CACHE_DIR, "rdf-files.tar.bz2");

// Size limits for the HTML edition (bytes): skip stubs and giant omnibus files.
const MIN_HTML = 12_000;
const MAX_HTML = 6_000_000;

async function ensureTarball() {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const local = process.env.RDF_TARBALL; // optional pre-downloaded file (local dev)
  if (local && fs.existsSync(local)) return local;
  if (fs.existsSync(TARBALL)) {
    const age = (Date.now() - fs.statSync(TARBALL).mtimeMs) / 86_400_000;
    if (age < MAX_AGE_DAYS) {
      console.log(`catalog: using cached feed (${age.toFixed(1)} days old)`);
      return TARBALL;
    }
  }
  console.log("catalog: downloading rdf-files.tar.bz2 ...");
  await download(FEED, TARBALL, { timeoutMs: 15 * 60_000 });
  return TARBALL;
}

const one = (re, s) => {
  const m = re.exec(s);
  return m ? decodeEntities(m[1].trim()) : "";
};
const all = (re, s) => [...s.matchAll(re)].map((m) => decodeEntities(m[1].trim()));

/** Extract what we need from one pgN.rdf document (regex is plenty for this fixed format). */
function parseRdf(xml) {
  const id = Number(one(/<pgterms:ebook rdf:about="ebooks\/(\d+)"/, xml));
  if (!id) return null;
  const type = one(/<dcterms:type>[\s\S]*?<rdf:value>([^<]*)<\/rdf:value>/, xml);
  if (type !== "Text") return null;
  const langs = all(/<dcterms:language>[\s\S]*?<rdf:value[^>]*>([^<]*)<\/rdf:value>/g, xml);
  if (langs.length !== 1 || langs[0] !== "en") return null;
  const rights = one(/<dcterms:rights>([^<]*)<\/dcterms:rights>/, xml);
  // Only books not restricted by US copyright. Skips the few "Copyrighted. Read the copyright notice..." titles.
  if (!/^Public domain in the USA/i.test(rights)) return null;

  const html = /<pgterms:file rdf:about="https:\/\/www\.gutenberg\.org\/ebooks\/\d+\.html\.images">([\s\S]*?)<\/pgterms:file>/.exec(xml);
  if (!html) return null;
  const htmlSize = Number(one(/<dcterms:extent[^>]*>(\d+)</, html[1]));
  const htmlModified = one(/<dcterms:modified[^>]*>([^<]+)</, html[1]);
  if (htmlSize < MIN_HTML || htmlSize > MAX_HTML) return null;

  const creators = [...xml.matchAll(/<dcterms:creator>([\s\S]*?)<\/dcterms:creator>/g)].map((m) => {
    const raw = one(/<pgterms:name>([^<]*)<\/pgterms:name>/, m[1]);
    const birth = Number(one(/<pgterms:birthdate[^>]*>(-?\d+)</, m[1])) || null;
    const death = Number(one(/<pgterms:deathdate[^>]*>(-?\d+)</, m[1])) || null;
    return { raw, name: authorDisplay(raw), birth, death };
  }).filter((c) => c.name);

  const subjects = [...xml.matchAll(/<dcterms:subject>([\s\S]*?)<\/dcterms:subject>/g)]
    .filter((m) => m[1].includes("LCSH"))
    .map((m) => one(/<rdf:value>([^<]*)<\/rdf:value>/, m[1]))
    .filter(Boolean);
  const shelves = all(/<pgterms:bookshelf>[\s\S]*?<rdf:value>([^<]*)<\/rdf:value>/g, xml);
  const categories = shelves.filter((s) => s.startsWith("Category: ")).map((s) => s.slice(10).trim());

  let summary = one(/<pgterms:marc520>([\s\S]*?)<\/pgterms:marc520>/, xml);
  summary = summary.replace(/\s*\(This is an automatically generated summary\.\)\s*$/i, "").trim();

  // Reference works don't belong in a reading library.
  if (categories.some((c) => /Encyclopedias|Dictionaries/i.test(c))) return null;

  const title = one(/<dcterms:title>([\s\S]*?)<\/dcterms:title>/, xml).replace(/\s*[\r\n]+\s*/g, ": ").replace(/:\s*:/g, ":");
  if (!title) return null;
  if (/\b(dictionary|encyclop(a)?edia|cyclop(a)?edia|index of the project|thesaurus)\b/i.test(title)) return null;

  return {
    id,
    title,
    authors: creators.map(({ name, birth, death }) => ({ name, slug: slugify(name), birth, death })),
    downloads: Number(one(/<pgterms:downloads[^>]*>(\d+)</, xml)) || 0,
    issued: one(/<dcterms:issued[^>]*>([^<]+)</, xml),
    subjects,
    categories,
    summary,
    readingEase: one(/<pgterms:marc908>([^<]*)<\/pgterms:marc908>/, xml),
    htmlSize,
    htmlModified,
    hasCover: xml.includes(`pg${id}.cover.medium.jpg`),
  };
}

/** Minimal streaming tar reader over `bzip2 -dc`, calling onFile(name, buffer) for each regular file. */
function readTar(file, onFile) {
  return new Promise((resolve, reject) => {
    const proc = spawn("bzip2", ["-dc", file]);
    let buf = Buffer.alloc(0);
    let need = null; // { name, size, padded }
    proc.stdout.on("data", (chunk) => {
      buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
      for (;;) {
        if (!need) {
          if (buf.length < 512) break;
          const h = buf.subarray(0, 512);
          buf = buf.subarray(512);
          if (h.every((b) => b === 0)) continue;
          const name = h.subarray(0, 100).toString("utf8").replace(/\0.*$/s, "");
          const prefix = h.subarray(345, 500).toString("utf8").replace(/\0.*$/s, "");
          const size = parseInt(h.subarray(124, 136).toString("utf8").replace(/\0/g, "").trim() || "0", 8);
          const typeflag = String.fromCharCode(h[156] || 48);
          need = { name: prefix ? `${prefix}/${name}` : name, size, padded: Math.ceil(size / 512) * 512, file: typeflag === "0" || typeflag === "\0" };
        }
        if (buf.length < need.padded) break;
        if (need.file) onFile(need.name, buf.subarray(0, need.size));
        buf = buf.subarray(need.padded);
        need = null;
      }
    });
    proc.on("error", reject);
    proc.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`bzip2 exited ${code}`))));
  });
}

const normTitle = (t) =>
  t.toLowerCase().split(/[:;]/)[0].replace(/^(the|a|an)\s+/, "").replace(/[^a-z0-9]+/g, " ").trim();

async function main() {
  const t0 = Date.now();
  const tarball = await ensureTarball();
  const books = [];
  let seen = 0;
  await readTar(tarball, (name, data) => {
    if (!name.endsWith(".rdf")) return;
    seen++;
    const b = parseRdf(data.toString("utf8"));
    // JSON round-trip flattens regex slices so we don't retain every whole RDF string.
    if (b) books.push(JSON.parse(JSON.stringify(b)));
  });
  books.sort((a, b) => b.downloads - a.downloads);

  // Same work published twice (e.g. a re-transcription): keep the more popular one.
  const keyed = new Set();
  const picked = [];
  const want = bookCount();
  for (const b of books) {
    const key = `${normTitle(b.title)}|${b.authors[0]?.slug || ""}`;
    if (keyed.has(key)) continue;
    keyed.add(key);
    picked.push(b);
    if (picked.length >= want) break;
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(DATA_DIR, "catalog.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), totalEligible: books.length, books: picked }),
  );
  console.log(
    `catalog: ${seen} records, ${books.length} eligible English public-domain texts, picked ${picked.length} in ${((Date.now() - t0) / 1000).toFixed(0)}s`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
