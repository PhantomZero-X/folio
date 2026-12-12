// Step 4 (after `next build`): generate the static reader pages, sitemaps and robots.txt.
//
// Chapter pages are written as plain HTML rather than Next.js routes: with
// thousands of chapters, Next's export would add an RSC payload copy of every
// page (≈2x the size) and a much slower build, for pages that need no React.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { CONFIG, DATA_DIR, ROOT, escapeHtml, readJson } from "./lib.mjs";

const OUT = path.join(ROOT, "out");
const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
const SITE = (process.env.NEXT_PUBLIC_SITE_URL || `http://localhost:3000${BASE}`).replace(/\/+$/, "");
const NAME = process.env.NEXT_PUBLIC_SITE_NAME || CONFIG.name;
const abs = (p) => `${SITE}${p}`;

const t0 = Date.now();
if (!fs.existsSync(OUT)) throw new Error("out/ missing: run next build first");
const lib = readJson(path.join(DATA_DIR, "library.json"));
if (!lib) throw new Error("data/library.json missing");

const hash = (f) => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex").slice(0, 10);
const cssV = hash(path.join(OUT, "reader", "reader.css"));
const jsV = hash(path.join(OUT, "reader", "reader.js"));

const authorLine = (b) => b.authors.map((a) => a.name).join(", ") || "Anonymous";
const shortTitle = (t) => t.split(/[;]/)[0].split(/:\s/)[0].trim();
const plain = (html) =>
  html
    .replace(/<(h[1-6])[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1).replace(/\s+\S*$/, "")}…` : s);

const ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">`;
const I = {
  back: `${ICON}<path d="M15 18l-6-6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  toc: `${ICON}<path d="M4 6h16M4 12h16M4 18h10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  mark: `${ICON}<path d="M6 4h12v16l-6-4-6 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`,
  shelf: `${ICON}<path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  aa: `${ICON}<path d="M3 19l5-14 5 14M5 14h6M14 19l3.5-9 3.5 9M15.2 16h4.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  x: `${ICON}<path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
};

const PREFS_BOOT = `try{var p=JSON.parse(localStorage.getItem("folio:prefs")||"{}"),d=document.documentElement;d.dataset.theme=p.theme||"auto";d.dataset.font=p.font||"serif";d.dataset.width=p.width||"medium";if(p.size)d.style.setProperty("--r-size",p.size+"px")}catch(e){}`;

function seg(k, opts) {
  return `<div class="seg" role="group">${opts.map(([v, label, cls]) => `<button type="button" data-k="${k}" data-v="${v}"${cls ? ` class="${cls}"` : ""} aria-pressed="false">${label}</button>`).join("")}</div>`;
}

function page(b, sections, i) {
  const n = i + 1;
  const s = sections[i];
  const total = sections.length;
  const st = shortTitle(b.title);
  const author = authorLine(b);
  const url = abs(`/read/${b.id}/${n}/`);
  const title = clip(`${s.title} · ${st} by ${author}`, 90);
  const desc = clip(`${s.title} of ${st} by ${author}, free to read online. ${plain(s.html).slice(0, 220)}`, 158);
  const prev = i > 0 ? sections[i - 1] : null;
  const next = i < total - 1 ? sections[i + 1] : null;
  const image = b.cover ? abs(`/covers/${b.id}.jpg`) : abs("/og.png");
  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "Chapter",
      name: s.title,
      position: n,
      url,
      isAccessibleForFree: true,
      inLanguage: "en",
      wordCount: s.words,
      isPartOf: { "@type": "Book", name: b.title, url: abs(`/book/${b.id}/`), author: b.authors.map((a) => ({ "@type": "Person", name: a.name })) },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: NAME, item: abs("/") },
        { "@type": "ListItem", position: 2, name: b.title, item: abs(`/book/${b.id}/`) },
        { "@type": "ListItem", position: 3, name: s.title, item: url },
      ],
    },
  ];
  const e = escapeHtml;
  return `<!doctype html>
<html lang="en" data-theme="auto">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(title)} · ${e(NAME)}</title>
<meta name="description" content="${e(desc)}">
<link rel="canonical" href="${url}">
${prev ? `<link rel="prev" href="${abs(`/read/${b.id}/${n - 1}/`)}">\n` : ""}${next ? `<link rel="next" href="${abs(`/read/${b.id}/${n + 1}/`)}">\n` : ""}<meta name="theme-color" content="#0f0f12">
<meta property="og:type" content="article">
<meta property="og:site_name" content="${e(NAME)}">
<meta property="og:title" content="${e(title)}">
<meta property="og:description" content="${e(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${image}">
<meta name="twitter:card" content="summary">
<link rel="icon" href="${BASE}/icon.svg" type="image/svg+xml">
<script>${PREFS_BOOT}</script>
<link rel="stylesheet" href="${BASE}/reader/reader.css?v=${cssV}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
</head>
<body data-id="${b.id}" data-n="${n}" data-total="${total}" data-title="${e(b.title)}" data-author="${e(author)}" data-chapter="${e(s.title)}" data-cover="${b.cover ? 1 : 0}" data-base="${BASE}">
<div class="rprogress"><i></i></div>
<header class="rbar">
<a class="back" href="${BASE}/book/${b.id}/" aria-label="Back to ${e(st)}">${I.back}</a>
<button type="button" class="ibtn" id="btn-toc" aria-label="Contents" aria-expanded="false" aria-controls="toc">${I.toc}</button>
<div class="where"><b>${e(st)}</b><span>${e(s.title)} · ${n}/${total}</span></div>
<button type="button" class="ibtn" id="btn-bookmark" aria-label="Bookmark this spot" title="Bookmark this spot">${I.mark}</button>
<button type="button" class="ibtn" id="btn-shelf" aria-label="Add to shelf" aria-pressed="false">${I.shelf}</button>
<button type="button" class="ibtn" id="btn-settings" aria-label="Reading settings" aria-expanded="false" aria-controls="settings">${I.aa}</button>
</header>
<main class="text" id="text">
<p class="kicker">${e(st)} · ${n} of ${total}</p>
${s.html}
</main>
<nav class="rnav" aria-label="Chapters">
${prev ? `<a class="prev" data-prev href="${BASE}/read/${b.id}/${n - 1}/" rel="prev"><small>← Previous</small><b>${e(prev.title)}</b></a>` : `<span></span>`}
${next ? `<a class="next" data-next href="${BASE}/read/${b.id}/${n + 1}/" rel="next"><small>Next →</small><b>${e(next.title)}</b></a>` : `<a class="next" href="${BASE}/book/${b.id}/"><small>The end</small><b>Back to the book</b></a>`}
</nav>
<footer class="rfoot">
<div><a href="${BASE}/book/${b.id}/">${e(b.title)}</a> by ${e(author)} · public domain in the USA · <a href="${BASE}/book/${b.id}/#colophon">About this edition</a></div>
<div class="hint">Tip: use ← → keys or swipe to turn chapters.</div>
<div style="margin-top:10px"><a href="${BASE}/">${e(NAME)}</a> · <a href="${BASE}/shelf/">My shelf</a></div>
</footer>
<div class="scrim" hidden></div>
<aside class="panel drawer" id="toc" hidden aria-label="Contents">
<header><b>Contents</b><button type="button" class="ibtn" id="toc-close" aria-label="Close contents">${I.x}</button></header>
<ol><li style="padding:12px;color:var(--r-muted)">Loading…</li></ol>
</aside>
<div class="panel settings" id="settings" hidden role="dialog" aria-label="Reading settings">
<div class="row"><span class="lbl">Theme</span>${seg("theme", [["auto", "Auto", "t-auto"], ["light", "Light", "t-light"], ["sepia", "Sepia", "t-sepia"], ["dark", "Dark", "t-dark"]])}</div>
<div class="row"><span class="lbl">Text size</span><div class="size"><button type="button" id="size-down" aria-label="Smaller text">A−</button><output id="size-out">19px</output><button type="button" id="size-up" aria-label="Larger text">A+</button></div></div>
<div class="row"><span class="lbl">Font</span>${seg("font", [["serif", "Serif"], ["sans", "Sans"]])}</div>
<div class="row"><span class="lbl">Line width</span>${seg("width", [["narrow", "Narrow"], ["medium", "Medium"], ["wide", "Wide"]])}</div>
</div>
<div class="toast" role="status" aria-live="polite"></div>
<script src="${BASE}/reader/reader.js?v=${jsV}" defer></script>
</body>
</html>
`;
}

// 1) reader pages
let pages = 0;
let bytes = 0;
const readUrls = [];
fs.rmSync(path.join(OUT, "read"), { recursive: true, force: true });
for (const b of lib.books) {
  const sections = readJson(path.join(DATA_DIR, "text", `${b.id}.json`));
  if (!sections) {
    console.warn(`postbuild: missing text for ${b.id}`);
    continue;
  }
  for (let i = 0; i < sections.length; i++) {
    const dir = path.join(OUT, "read", String(b.id), String(i + 1));
    fs.mkdirSync(dir, { recursive: true });
    const html = page(b, sections, i);
    fs.writeFileSync(path.join(dir, "index.html"), html);
    pages++;
    bytes += Buffer.byteLength(html);
    readUrls.push(`/read/${b.id}/${i + 1}/`);
  }
  // /read/<id>/ -> first chapter
  const first = `${BASE}/read/${b.id}/1/`;
  fs.writeFileSync(
    path.join(OUT, "read", String(b.id), "index.html"),
    `<!doctype html><meta charset="utf-8"><title>${escapeHtml(b.title)}</title><meta name="robots" content="noindex"><link rel="canonical" href="${abs(`/read/${b.id}/1/`)}"><meta http-equiv="refresh" content="0;url=${first}"><a href="${first}">Start reading</a>`,
  );
}

// 2) remove placeholder routes Next needed for empty static params (they render the 404 page)
for (const p of ["subject/_"]) fs.rmSync(path.join(OUT, p), { recursive: true, force: true });
(function prune(dir, rel) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!ent.isDirectory() || (rel === "" && ["_next", "read", "reader", "covers", "data", "404", "_not-found"].includes(ent.name))) continue;
    const sub = path.join(dir, ent.name);
    const idx = path.join(sub, "index.html");
    if (fs.existsSync(idx) && fs.readFileSync(idx, "utf8").includes('<meta name="robots" content="noindex"/>')) {
      fs.rmSync(sub, { recursive: true, force: true });
      const txt = `${sub}.txt`;
      if (fs.existsSync(txt)) fs.rmSync(txt);
      continue;
    }
    prune(sub, `${rel}/${ent.name}`);
    if (!fs.readdirSync(sub).some((f) => !f.endsWith(".txt"))) fs.rmSync(sub, { recursive: true, force: true });
  }
})(OUT, "");

// 3) sitemaps: Next pages (walk out/) + reader pages, split under the 50k/50MB limits
const NOINDEX = new Set(["/search/", "/shelf/", "/404/", "/_not-found/"]);
const nextUrls = [];
(function walk(dir, rel) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.isDirectory()) {
      if (rel === "" && ["_next", "read", "reader", "covers", "data"].includes(ent.name)) continue;
      walk(path.join(dir, ent.name), `${rel}/${ent.name}`);
    } else if (ent.name === "index.html") {
      const u = `${rel}/`;
      if (!NOINDEX.has(u)) nextUrls.push(u);
    }
  }
})(OUT, "");
nextUrls.sort((a, b) => (a === "/" ? -1 : b === "/" ? 1 : a.localeCompare(b)));

const today = new Date().toISOString().slice(0, 10);
const urlset = (urls) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${escapeHtml(abs(u))}</loc><lastmod>${today}</lastmod></url>`).join("\n")}\n</urlset>\n`;
const CHUNK = 20_000;
const files = [];
fs.writeFileSync(path.join(OUT, "sitemap-pages.xml"), urlset(nextUrls));
files.push("sitemap-pages.xml");
for (let k = 0; k * CHUNK < readUrls.length; k++) {
  const f = `sitemap-read-${k + 1}.xml`;
  fs.writeFileSync(path.join(OUT, f), urlset(readUrls.slice(k * CHUNK, (k + 1) * CHUNK)));
  files.push(f);
}
fs.writeFileSync(
  path.join(OUT, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${files.map((f) => `<sitemap><loc>${abs(`/${f}`)}</loc><lastmod>${today}</lastmod></sitemap>`).join("\n")}\n</sitemapindex>\n`,
);

// 4) robots.txt (only honoured at a domain root; on a project page submit the sitemap in Search Console)
fs.writeFileSync(path.join(OUT, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${abs("/sitemap.xml")}\n`);
fs.writeFileSync(path.join(OUT, ".nojekyll"), "");

console.log(
  `postbuild: ${pages} chapter pages (${(bytes / 1e6).toFixed(1)} MB) for ${lib.books.length} books, ${nextUrls.length} other pages, ${files.length} sitemaps, ${((Date.now() - t0) / 1000).toFixed(1)}s`,
);
