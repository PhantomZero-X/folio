// Shared helpers for the build scripts (Node stdlib only).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const CONFIG = JSON.parse(fs.readFileSync(path.join(ROOT, "site.config.json"), "utf8"));
export const CACHE_DIR = path.resolve(ROOT, process.env.FOLIO_CACHE_DIR || ".cache");
export const DATA_DIR = path.join(ROOT, "data");
export const UA = `${CONFIG.name}-builder/1.0 (+${CONFIG.repoUrl}; static public-domain library, low-rate)`;

export const bookCount = () => Number(process.env.BOOK_COUNT || CONFIG.bookCount);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** GET a URL to a file (atomic rename). Throws on non-2xx. Returns false on 404. */
export async function download(url, dest, { timeoutMs = 60_000, retries = 2 } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(timeoutMs), redirect: "follow" });
      if (res.status === 404) return false;
      if (res.status === 429 || res.status === 403) {
        // Gutenberg is telling us to back off. Never hammer: stop the whole run.
        const err = new Error(`HTTP ${res.status} from ${url} (rate limited or blocked); stopping`);
        err.fatal = true;
        throw err;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      const tmp = `${dest}.part`;
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(tmp, Buffer.from(await res.arrayBuffer()));
      fs.renameSync(tmp, dest);
      return true;
    } catch (e) {
      if (e.fatal || attempt >= retries) throw e;
      await sleep(3000 * (attempt + 1));
    }
  }
}

const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0" };
export function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return NAMED[e.toLowerCase()] ?? m;
  });
}

export function slugify(s) {
  return s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "x";
}

/** "Doyle, Arthur Conan" -> "Arthur Conan Doyle"; drops "(Herbert George)" expansions. */
export function authorDisplay(raw) {
  let s = raw.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim();
  const parts = s.split(",").map((p) => p.trim()).filter(Boolean);
  // "Marcus Aurelius, Emperor of Rome" / "Tolstoy, Leo, graf": drop honorific parts.
  const honorific = /^(Emperor|Empress|King|Queen|Pope|Saint|St\.|Lord|Lady|Sir|Baron|Baroness|Count|Countess|graf|grafinia|Viscount|Earl|Duke|Prince|Princess|freiherr|marquis|comte)\b/i;
  while (parts.length > 1 && honorific.test(parts[parts.length - 1])) parts.pop();
  if (parts.length === 1) return parts[0];
  if (parts.length >= 2 && !/^(Jr|Sr)\.?$/.test(parts[2] || "")) return `${parts[1]} ${parts[0]}`;
  if (parts.length === 2 && !/^(Jr|Sr|[IVX]+)\.?$/.test(parts[1])) s = `${parts[1]} ${parts[0]}`;
  else if (parts.length === 3 && /^(Jr|Sr)\.?$/.test(parts[2])) s = `${parts[1]} ${parts[0]} ${parts[2]}`;
  return s;
}

export const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function readJson(file, fallback = null) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}
