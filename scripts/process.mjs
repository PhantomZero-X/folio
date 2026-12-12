// Turn one Gutenberg HTML edition into clean, split, self-contained chapter HTML.
//
// - Drops the Project Gutenberg header, footer and license, plus any remaining
//   paragraph mentioning Project Gutenberg. Per gutenberg.org/policy/license.html,
//   a text stripped of the license and all references to Project Gutenberg is
//   unrestricted in the US; we then credit the source only in a colophon (allowed).
// - Allowlist sanitizer: no scripts, styles, event handlers, iframes, forms or
//   inline styles survive. Images become short "[Illustration: ...]" captions
//   (we don't host or hotlink book images).
// - Splits at the dominant heading level, merges tiny sections, splits huge ones,
//   and rewrites internal #anchor links across the new chapter pages.

import { parse, HTMLElement, TextNode } from "node-html-parser";

const KEEP = new Set(
  "p div span br hr em i b strong u s sub sup small blockquote pre code h1 h2 h3 h4 h5 h6 ul ol li dl dt dd table thead tbody tfoot tr td th caption a figure figcaption abbr cite q ins del section article aside header footer var kbd samp mark".split(" "),
);
const DROP = new Set(
  "script style link meta iframe object embed form input button select textarea svg math audio video source track noscript head title canvas map area base template frameset frame applet".split(" "),
);
const RENAME = { center: "div", big: "span", tt: "code", strike: "s", font: null, ins: "ins" };
const BLOCKS = new Set("p div blockquote pre ul ol dl table figure hr h1 h2 h3 h4 h5 h6 section article aside header footer li dd dt".split(" "));
const PG_RE = /project\s+gutenberg|gutenberg\.org|gutenberg-tm|pglaf|\bpgdp\b|distributed\s+proofread/i;

function mapClass(cls, tag) {
  const out = new Set();
  for (const c of (cls || "").toLowerCase().split(/\s+/)) {
    if (!c) continue;
    if (/center|centre|^c$|tac/.test(c)) out.add("c");
    else if (/right|^r$|tar/.test(c)) out.add("r");
    else if (/smcap|smallcap|^sc$|caps/.test(c)) out.add("sc");
    else if (/poem|verse|stanza|poetry|^stz/.test(c)) out.add("poem");
    else if (/^i\d+$|indent\d|^in\d/.test(c)) out.add("in");
    else if (/letter|^sig|signature|salut|closing/.test(c)) out.add("letter");
    else if (/footnote|^fn|^note/.test(c)) out.add("fn");
    else if (/^(hang|hanging)/.test(c)) out.add("hang");
    else if (/caption/.test(c)) out.add("cap");
    else if (/^(gesperrt|spaced|wide)/.test(c)) out.add("sp");
  }
  if (tag === "center") out.add("c");
  return [...out].join(" ");
}

function textOf(node) {
  return node.textContent.replace(/\s+/g, " ").trim();
}

/** Recursively sanitize in place. Returns nothing; replaces/removes children. */
function sanitize(el) {
  for (const child of [...el.childNodes]) {
    if (child instanceof TextNode) continue;
    if (!(child instanceof HTMLElement)) {
      child.remove?.();
      el.removeChild?.(child);
      continue;
    }
    let tag = child.rawTagName ? child.rawTagName.toLowerCase() : "";
    if (!tag) continue;
    if (DROP.has(tag)) {
      child.remove();
      continue;
    }
    const cls = child.getAttribute("class") || "";
    if (/\bpage(num|no|_?number)?\b|\bpagenum\b|\bpgnum\b|\blinenum\b/i.test(cls) && /^(span|div|a|p)$/.test(tag) && textOf(child).length < 20) {
      child.remove();
      continue;
    }
    if (tag === "img") {
      const alt = (child.getAttribute("alt") || "").replace(/\s+/g, " ").trim();
      // drop-cap images ("M" + "R. BENNET"): keep the letter as text
      if (/^[A-Za-z0-9“‘"']{1,2}$/.test(alt)) {
        child.replaceWith(escapeText(alt));
        continue;
      }
      if (alt.length > 2 && !/^(cover|image|illustration|decoration|ornament|\[?illustration\]?)$/i.test(alt)) {
        child.replaceWith(`<span class="ill">[Illustration: ${escapeText(alt.replace(/^\[|\]$/g, "").replace(/^Illustration:\s*/i, ""))}]</span>`);
      } else child.remove();
      continue;
    }
    sanitize(child);
    if (tag in RENAME) {
      const to = RENAME[tag];
      if (!to) {
        child.replaceWith(child.innerHTML);
        continue;
      }
      child.tagName = to.toUpperCase();
      child.rawTagName = to;
      tag = to;
    }
    if (!KEEP.has(tag)) {
      child.replaceWith(child.innerHTML); // unknown wrapper: keep its content
      continue;
    }
    // attributes: allowlist
    const attrs = child.attributes;
    const keep = {};
    if (attrs.id && /^[\w:.-]{1,80}$/.test(attrs.id)) keep.id = attrs.id;
    else if (attrs.name && tag === "a" && /^[\w:.-]{1,80}$/.test(attrs.name)) keep.id = attrs.name;
    const mc = mapClass(cls, child.rawTagName === "div" && attrs.align === "center" ? "center" : tag);
    if (mc) keep.class = mc;
    if ((tag === "td" || tag === "th") && /^\d{1,2}$/.test(attrs.colspan || "")) keep.colspan = attrs.colspan;
    if ((tag === "td" || tag === "th") && /^\d{1,2}$/.test(attrs.rowspan || "")) keep.rowspan = attrs.rowspan;
    if (tag === "a") {
      const href = (attrs.href || "").trim();
      if (href.startsWith("#") && href.length > 1) keep.href = href;
      else if (/^https?:\/\//i.test(href) && !/gutenberg\.org/i.test(href)) {
        keep.href = href;
        keep.rel = "nofollow noopener";
      }
      // relative file links (images/, other files) and Gutenberg links lose their href
    }
    for (const k of Object.keys(attrs)) child.removeAttribute(k);
    for (const [k, v] of Object.entries(keep)) child.setAttribute(k, v);
    if ((tag === "a" && !keep.href && !keep.id) || (tag === "span" && !Object.keys(keep).length)) child.replaceWith(child.innerHTML);
  }
}

function escapeText(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Remove remaining blocks that reference Project Gutenberg (transcriber credits, etc.). */
function stripPgRefs(root) {
  const blocks = root.querySelectorAll("p, li, dd, dt, h1, h2, h3, h4, h5, h6, pre, td, blockquote, div, span");
  for (const el of blocks) {
    if (!el.parentNode) continue;
    if (!PG_RE.test(el.textContent)) continue;
    // remove the deepest matching element only
    const deeper = el.querySelectorAll("p, li, dd, dt, h1, h2, h3, h4, h5, h6, pre, td, blockquote, div, span").some((d) => PG_RE.test(d.textContent));
    if (!deeper) el.remove();
  }
  // any leftover text node mention (rare): scrub the phrase itself
  for (const t of walkText(root)) if (PG_RE.test(t.rawText)) t.rawText = t.rawText.replace(/project\s+gutenberg(-tm)?/gi, "the original edition");
}

function* walkText(node) {
  for (const c of node.childNodes) {
    if (c instanceof TextNode) yield c;
    else if (c instanceof HTMLElement) yield* walkText(c);
  }
}

const HEAD_RE = /^h([1-6])$/;
const level = (el) => (el instanceof HTMLElement && HEAD_RE.test(el.rawTagName?.toLowerCase() || "") ? Number(el.rawTagName[1]) : 0);

function pickSplitLevel(root) {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const h of root.querySelectorAll("h1, h2, h3, h4")) {
    if (h.closest("table")) continue;
    if (textOf(h).length === 0) continue;
    counts[level(h)]++;
  }
  let best = 0;
  for (const L of [2, 3, 4]) if (counts[L] >= 3 && counts[L] > (counts[best] || 0) * 1.2) best = L;
  if (!best && counts[1] >= 3) best = 1;
  return best;
}

function containsSplitHeading(el, L) {
  return el.querySelectorAll("h1, h2, h3, h4, h5, h6").some((h) => level(h) <= L && !h.closest("table"));
}

function flatten(node, L, out) {
  for (const c of node.childNodes) {
    if (c instanceof TextNode) {
      if (c.rawText.trim()) out.push(c);
      continue;
    }
    if (!(c instanceof HTMLElement)) continue;
    const tag = c.rawTagName.toLowerCase();
    if (!level(c) && tag !== "table" && containsSplitHeading(c, L)) flatten(c, L, out);
    else out.push(c);
  }
}

const htmlOf = (n) => (n instanceof TextNode ? n.rawText : n.outerHTML);
const textLen = (nodes) => nodes.reduce((s, n) => s + (n instanceof TextNode ? n.rawText.trim().length : textOf(n).length), 0);

function cleanTitle(s) {
  s = s.replace(/\s+/g, " ").replace(/^[\s.:,;—–-]+|[\s.:,;—–-]+$/g, "").trim();
  if (s.length > 90) s = `${s.slice(0, 87).replace(/\s+\S*$/, "")}…`;
  // ALL CAPS -> Title Case (keeps roman numerals)
  if (s.length > 3 && s === s.toUpperCase() && /[A-Z]{3}/.test(s)) {
    s = s.toLowerCase().replace(/(^|[\s\-—(“"])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/\b([ivxlcdm]+)\b/gi, (m) => (/^[ivxlcdm]+$/i.test(m) && m.length <= 7 ? m.toUpperCase() : m));
  }
  return s;
}

const MIN_SECTION_CHARS = 1500;
const MAX_SECTION_HTML = 140_000;
const TARGET_PART_HTML = 70_000;

/**
 * @returns {{ sections: {title:string, html:string, words:number}[], words:number, excerpt:string }}
 */
export function processBook(rawHtml, { title: bookTitle } = {}) {
  const doc = parse(rawHtml, { comment: false, lowerCaseTagName: false, blockTextElements: { pre: true } });
  const body = doc.querySelector("body") || doc;
  for (const sel of ["#pg-header", "#pg-footer", ".pg-boilerplate", "#pg-machine-header", "section.pg-boilerplate"]) {
    for (const el of body.querySelectorAll(sel)) el.remove();
  }
  // Older files without the markers: cut at the *** START/END *** separators if present.
  let html = body.innerHTML;
  const start = html.search(/\*\*\*\s*START OF (THE|THIS) PROJECT GUTENBERG[^*]*\*\*\*/i);
  if (start >= 0) html = html.slice(html.indexOf("***", start + 3) + 3);
  const end = html.search(/\*\*\*\s*END OF (THE|THIS) PROJECT GUTENBERG/i);
  if (end >= 0) html = html.slice(0, end);
  const root = parse(`<div id="__root">${html}</div>`, { comment: false, blockTextElements: { pre: true } }).querySelector("#__root");

  sanitize(root);
  stripPgRefs(root);
  // drop empty paragraphs / divs
  for (const el of root.querySelectorAll("p, div, span, blockquote")) {
    if (!el.parentNode) continue;
    if (!textOf(el) && !el.querySelector("hr, br, [id], table") && !el.getAttribute("id")) el.remove();
  }

  // Illustrations inside headings: keep the heading text clean.
  for (const h of root.querySelectorAll("h1, h2, h3, h4, h5, h6")) {
    const ills = h.querySelectorAll(".ill, .cap");
    if (!ills.length) continue;
    const clone = parse(h.outerHTML).firstChild;
    for (const x of clone.querySelectorAll(".ill, .cap")) x.remove();
    const rest = textOf(clone);
    for (const ill of ills) {
      if (rest) ill.remove();
      else if (ill.classList.contains("ill")) ill.replaceWith(escapeText(textOf(ill).replace(/^\[Illustration:\s*/, "").replace(/\]$/, "")));
    }
  }
  // leading <br>s inside headings
  for (const h of root.querySelectorAll("h1, h2, h3, h4, h5, h6")) h.innerHTML = h.innerHTML.replace(/^(\s*<br\s*\/?>\s*)+/i, "").replace(/(<br\s*\/?>\s*){2,}/gi, "<br>");
  // links that lost their target and carry no anchor
  for (const a of root.querySelectorAll("a")) if (!a.getAttribute("href") && !a.getAttribute("id")) a.replaceWith(a.innerHTML);

  const L = pickSplitLevel(root);
  const blocks = [];
  if (L) flatten(root, L, blocks);
  else for (const c of root.childNodes) if (!(c instanceof TextNode) || c.rawText.trim()) blocks.push(c);

  // 1) cut at headings
  /** @type {{titles:string[], nodes:any[]}[]} */
  let secs = [{ titles: [], nodes: [] }];
  for (const b of blocks) {
    const lv = level(b);
    if (L && lv && lv <= L && textOf(b)) {
      const cur = secs[secs.length - 1];
      if (textLen(cur.nodes.filter((n) => !level(n))) === 0) {
        cur.titles.push(textOf(b));
        cur.nodes.push(b);
        continue;
      }
      // carry trailing text-less blocks (empty anchors) into the new section
      const carry = [];
      while (cur.nodes.length && textLen([cur.nodes[cur.nodes.length - 1]]) === 0) carry.unshift(cur.nodes.pop());
      secs.push({ titles: [textOf(b)], nodes: [...carry, b] });
    } else secs[secs.length - 1].nodes.push(b);
  }
  secs = secs.filter((s) => s.nodes.length && (textLen(s.nodes) > 0 || s.nodes.some((n) => n instanceof HTMLElement && n.querySelector?.("[id]"))));

  // 2) merge tiny sections into the following one (front-matter pieces, part titles)
  const merged = [];
  for (let i = 0; i < secs.length; i++) {
    const s = secs[i];
    if (textLen(s.nodes) < MIN_SECTION_CHARS && i < secs.length - 1) {
      secs[i + 1] = { titles: [...s.titles, ...secs[i + 1].titles], nodes: [...s.nodes, ...secs[i + 1].nodes], merged: true };
      continue;
    }
    merged.push(s);
  }
  if (merged.length > 1 && textLen(merged[merged.length - 1].nodes) < 400) {
    const last = merged.pop();
    merged[merged.length - 1].nodes.push(...last.nodes);
  }

  // 3) split huge sections at block boundaries
  const final = [];
  for (const s of merged) {
    const size = s.nodes.reduce((a, n) => a + htmlOf(n).length, 0);
    if (size <= MAX_SECTION_HTML) {
      final.push(s);
      continue;
    }
    // if the section is one giant wrapper element, open it up first
    let nodes = s.nodes;
    while (nodes.length === 1 && nodes[0] instanceof HTMLElement && nodes[0].childNodes.length > 1 && !level(nodes[0])) {
      nodes = nodes[0].childNodes.filter((c) => !(c instanceof TextNode) || c.rawText.trim());
    }
    let part = [];
    let partSize = 0;
    let n = 1;
    const flush = () => {
      if (!part.length) return;
      final.push({ titles: s.titles, part: n++, nodes: part });
      part = [];
      partSize = 0;
    };
    for (const node of nodes) {
      const len = htmlOf(node).length;
      if (partSize + len > TARGET_PART_HTML && partSize > TARGET_PART_HTML / 3) flush();
      part.push(node);
      partSize += len;
    }
    flush();
    if (n === 2) final[final.length - 1].part = undefined;
  }

  // titles
  let untitled = 0;
  const squash = (x) => x.toLowerCase().replace(/[^a-z0-9]+/g, "");
  const bt = squash(bookTitle || "");
  const NOISE = /^(contents|table of contents|illustrations|list of illustrations|by\b|transcriber|note)/i;
  const PART = /^(book|part|volume|vol\.?|act|canto|section)\b/i;
  const sections = final.map((s, i) => {
    let t = s.titles.map(cleanTitle).filter(Boolean);
    const useful = t.filter((x) => !NOISE.test(x) && squash(x) !== bt && !(bt && bt.startsWith(squash(x)) && squash(x).length > 3));
    if (useful.length) t = useful;
    let title = t[t.length - 1] || "";
    if (t.length >= 2 && PART.test(t[t.length - 2]) && !PART.test(title)) title = `${t[t.length - 2]}: ${title}`;
    if (!title) title = i === 0 ? "Opening" : `Section ${i + 1}`;
    if (s.part) title = `${title} (part ${s.part})`;
    return { title, nodes: s.nodes };
  });
  if (!sections.length) sections.push({ title: "Text", nodes: [] });

  // 4) anchors: id -> section index, then rewrite internal links
  const idToSec = new Map();
  const htmlParts = sections.map((s, i) => {
    const frag = parse(`<div>${s.nodes.map(htmlOf).join("\n")}</div>`, { comment: false, blockTextElements: { pre: true } }).firstChild;
    for (const el of frag.querySelectorAll("[id]")) idToSec.set(el.getAttribute("id"), i);
    return frag;
  });
  let words = 0;
  const out = htmlParts.map((frag, i) => {
    for (const a of frag.querySelectorAll("a[href^='#']")) {
      const id = a.getAttribute("href").slice(1);
      const target = idToSec.get(id);
      if (target === undefined) {
        if (a.getAttribute("id")) a.removeAttribute("href");
        else a.replaceWith(a.innerHTML);
      }
      else if (target !== i) a.setAttribute("href", `../${target + 1}/#${id}`);
    }
    const text = textOf(frag);
    const w = text ? text.split(" ").length : 0;
    words += w;
    return { title: sections[i].title, html: frag.innerHTML.replace(/\n{3,}/g, "\n\n").trim(), words: w };
  });

  // short plain-text excerpt for descriptions, from the first section with real prose
  let excerpt = "";
  for (const s of out) {
    const p = parse(s.html)
      .querySelectorAll("p")
      .filter((el) => el.querySelectorAll("a").length < 3)
      .map(textOf)
      .find((t) => t.length > 160);
    if (p) {
      excerpt = p.slice(0, 300);
      break;
    }
  }
  return { sections: out, words, excerpt, splitLevel: L };
}
