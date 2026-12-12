"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { asset } from "@/lib/site";
import { overall, useBookmarks, useProgress, useShelf, type Progress } from "./store";

function MiniCover({ id, cover, title }: { id: number | string; cover?: boolean; title: string }) {
  if (cover === false) return <div className="cover cover-gen" style={{ ["--h" as string]: (Number(id) * 47) % 360 }} aria-hidden="true" />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="cover" src={asset(`/covers/${id}.jpg`)} alt={`Cover of ${title}`} loading="lazy" width={54} height={81} />;
}

const readHref = (id: string | number, p?: Progress) => `/read/${id}/${p ? p.n : 1}/`;

/** Home page strip: hidden until there is something to continue. */
export function ContinueReading() {
  const [progress, , ready] = useProgress();
  const items = Object.entries(progress)
    .sort((a, b) => b[1].t - a[1].t)
    .slice(0, 6);
  if (!ready || !items.length) return null;
  return (
    <section className="section">
      <div className="section-head">
        <h2>Continue reading</h2>
        <Link href="/shelf/">My shelf →</Link>
      </div>
      <div className="cont">
        {items.map(([id, p]) => (
          <a key={id} className="cont-item" href={asset(readHref(id, p))}>
            <MiniCover id={id} cover={p.cover} title={p.title} />
            <div>
              <b>{p.title}</b>
              <span>
                {p.chapter} · {Math.round(overall(p) * 100)}%
              </span>
              <div className="progressbar">
                <i style={{ width: `${Math.round(overall(p) * 100)}%` }} />
              </div>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}

/** Book page buttons: start/continue + shelf toggle. */
export function BookActions({ id, title, author, cover, total }: { id: number; title: string; author: string; cover: boolean; total: number }) {
  const [progress] = useProgress();
  const [shelf, setShelf] = useShelf();
  const p = progress[id];
  const onShelf = Boolean(shelf[id]);
  const toggle = () => {
    const next = { ...shelf };
    if (onShelf) delete next[id];
    else next[id] = { title, author, added: Date.now(), cover };
    setShelf(next);
  };
  return (
    <div className="side-actions">
      <a className="btn primary block" href={asset(readHref(id, p))}>
        {p ? `Continue · ${Math.round(overall(p) * 100)}%` : "Start reading"}
      </a>
      <button type="button" className={`btn block${onShelf ? " on" : ""}`} onClick={toggle} aria-pressed={onShelf} style={{ marginTop: 10 }}>
        {onShelf ? "✓ On your shelf" : "+ Add to shelf"}
      </button>
      {p && p.n > 1 && total > 0 ? <p className="muted" style={{ fontSize: 13, margin: "10px 0 0" }}>Chapter {p.n} of {total}</p> : null}
    </div>
  );
}

/** Marks read / current chapters in the book page's table of contents. */
export function TocMarker({ id }: { id: number }) {
  const [progress] = useProgress();
  const p = progress[id];
  useEffect(() => {
    const links = document.querySelectorAll<HTMLAnchorElement>(".toc a[data-n]");
    links.forEach((a) => {
      const n = Number(a.dataset.n);
      a.classList.toggle("done", Boolean(p && n < p.n));
      a.classList.toggle("here", Boolean(p && n === p.n));
    });
  }, [p]);
  return null;
}

export function ShelfView() {
  const [progress, setProgress, ready] = useProgress();
  const [shelf, setShelf] = useShelf();
  const [bookmarks, setBookmarks] = useBookmarks();
  if (!ready) return <div className="empty">Loading your shelf…</div>;

  const reading = Object.entries(progress).sort((a, b) => b[1].t - a[1].t);
  const saved = Object.entries(shelf).sort((a, b) => b[1].added - a[1].added);
  const forget = (id: string) => {
    const next = { ...progress };
    delete next[id];
    setProgress(next);
  };
  const unshelve = (id: string) => {
    const next = { ...shelf };
    delete next[id];
    setShelf(next);
  };
  const exportData = () => {
    const blob = new Blob([JSON.stringify({ progress, shelf, bookmarks }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "folio-shelf.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <section className="section" style={{ marginTop: 0 }}>
        <div className="section-head">
          <h2>Reading now</h2>
        </div>
        {reading.length ? (
          <div className="cont">
            {reading.map(([id, p]) => (
              <div key={id} className="cont-item">
                <MiniCover id={id} cover={p.cover} title={p.title} />
                <div>
                  <a href={asset(readHref(id, p))}>
                    <b>{p.title}</b>
                  </a>
                  <span>
                    {p.author} · {p.chapter} · {Math.round(overall(p) * 100)}%
                  </span>
                  <div className="progressbar">
                    <i style={{ width: `${Math.round(overall(p) * 100)}%` }} />
                  </div>
                  <div className="row-actions" style={{ marginTop: 8 }}>
                    <a className="linkbtn" href={asset(readHref(id, p))}>
                      Continue
                    </a>
                    <Link className="linkbtn" href={`/book/${id}/`}>
                      Details
                    </Link>
                    <button type="button" className="linkbtn" onClick={() => forget(id)}>
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty">
            Nothing in progress yet. <Link href="/books/" style={{ color: "var(--accent)" }}>Pick a book</Link> and your place is saved automatically.
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Saved for later</h2>
        </div>
        {saved.length ? (
          <div className="cont">
            {saved.map(([id, s]) => (
              <div key={id} className="cont-item">
                <MiniCover id={id} cover={s.cover} title={s.title} />
                <div>
                  <Link href={`/book/${id}/`}>
                    <b>{s.title}</b>
                  </Link>
                  <span>{s.author}</span>
                  <div className="row-actions">
                    <a className="linkbtn" href={asset(readHref(id, progress[id]))}>
                      Read
                    </a>
                    <button type="button" className="linkbtn" onClick={() => unshelve(id)}>
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty">Use “Add to shelf” on any book to keep it here.</div>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Bookmarks</h2>
        </div>
        {bookmarks.length ? (
          <div className="bm-list">
            {[...bookmarks]
              .sort((a, b) => b.ts - a.ts)
              .map((b) => (
                <div key={`${b.id}-${b.n}-${b.ts}`} className="bm">
                  <a href={`${asset(`/read/${b.id}/${b.n}/`)}#p=${b.pct.toFixed(4)}`}>
                    <b>
                      {b.title} · {b.chapter}
                    </b>
                    <span>{b.text ? `“${b.text}”` : `${Math.round(b.pct * 100)}% through the chapter`}</span>
                  </a>
                  <button type="button" className="linkbtn" onClick={() => setBookmarks(bookmarks.filter((x) => x !== b))}>
                    Delete
                  </button>
                </div>
              ))}
          </div>
        ) : (
          <div className="empty">Tap the bookmark icon while reading to save a spot.</div>
        )}
      </section>

      <p className="muted" style={{ fontSize: 13, marginTop: 32 }}>
        Everything here is stored only in this browser (no account, nothing sent anywhere).{" "}
        <button type="button" className="linkbtn" onClick={exportData} style={{ textDecoration: "underline" }}>
          Download a backup
        </button>
      </p>
    </>
  );
}

type Entry = [number, string, string, string, number];

const norm = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

function score(e: Entry, terms: string[], q: string, idx: number) {
  const title = norm(e[1]);
  const author = norm(e[2]);
  const cats = norm(e[3]);
  let s = 0;
  for (const t of terms) {
    if (title.includes(t)) s += title.split(" ").includes(t) ? 10 : 6;
    else if (author.includes(t)) s += author.split(" ").includes(t) ? 8 : 5;
    else if (cats.includes(t)) s += 2;
    else return 0;
  }
  if (title.startsWith(q)) s += 12;
  if (title === q) s += 20;
  return s + Math.max(0, 5 - idx / 100); // popularity tiebreak (index is popularity order)
}

interface OLDoc {
  key: string;
  title: string;
  author_name?: string[];
  first_publish_year?: number;
  cover_i?: number;
  ebook_access?: string;
}

export function SearchView() {
  const [index, setIndex] = useState<Entry[] | null>(null);
  const [q, setQ] = useState("");
  const [ol, setOl] = useState<{ q: string; docs: OLDoc[]; error?: boolean } | null>(null);
  const [olLoading, setOlLoading] = useState(false);

  useEffect(() => {
    const initial = new URLSearchParams(location.search).get("q") || "";
    setQ(initial);
    fetch(asset("/data/search.json"))
      .then((r) => r.json())
      .then(setIndex)
      .catch(() => setIndex([]));
  }, []);

  useEffect(() => {
    const url = new URL(location.href);
    if (q) url.searchParams.set("q", q);
    else url.searchParams.delete("q");
    history.replaceState(null, "", url);
  }, [q]);

  const results = useMemo(() => {
    const nq = norm(q);
    if (!index || !nq) return [];
    const terms = nq.split(" ");
    return index
      .map((e, i) => [e, score(e, terms, nq, i)] as const)
      .filter(([, s]) => s > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 60)
      .map(([e]) => e);
  }, [index, q]);

  const searchOpenLibrary = async () => {
    const term = q.trim();
    if (!term) return;
    setOlLoading(true);
    try {
      const r = await fetch(
        `https://openlibrary.org/search.json?q=${encodeURIComponent(term)}&limit=12&fields=key,title,author_name,first_publish_year,cover_i,ebook_access`,
      );
      const j = await r.json();
      setOl({ q: term, docs: j.docs || [] });
    } catch {
      setOl({ q: term, docs: [], error: true });
    } finally {
      setOlLoading(false);
    }
  };

  return (
    <>
      <div className="bigsearch" style={{ margin: "0 0 8px", maxWidth: 680 }}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          value={q}
          autoFocus
          onChange={(e) => setQ(e.target.value)}
          placeholder="Title, author or subject"
          aria-label="Search books"
        />
      </div>
      {!index ? (
        <p className="muted">Loading the catalog…</p>
      ) : !q.trim() ? (
        <p className="muted">Search {index.length.toLocaleString("en-US")} books by title, author or subject.</p>
      ) : (
        <>
          <p className="muted" style={{ margin: "12px 0" }}>
            {results.length ? `${results.length}${results.length === 60 ? "+" : ""} match${results.length === 1 ? "" : "es"} in this library` : "No matches in this library."}
          </p>
          <div className="results">
            {results.map((e) => (
              <Link key={e[0]} href={`/book/${e[0]}/`} className="result">
                <MiniCover id={e[0]} cover={Boolean(e[4])} title={e[1]} />
                <div>
                  <b>{e[1]}</b>
                  <span>
                    {e[2] || "Anonymous"}
                    {e[3] ? ` · ${e[3]}` : ""}
                  </span>
                </div>
              </Link>
            ))}
          </div>
          <section className="section">
            <div className="section-head">
              <h2>Find more elsewhere</h2>
            </div>
            {ol && ol.q === q.trim() ? (
              ol.error ? (
                <p className="muted">Open Library didn&apos;t respond. Try again in a moment.</p>
              ) : ol.docs.length ? (
                <div className="results">
                  {ol.docs.map((d) => (
                    <a key={d.key} href={`https://openlibrary.org${d.key}`} className="result" rel="noopener" target="_blank">
                      {d.cover_i ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img className="cover" src={`https://covers.openlibrary.org/b/id/${d.cover_i}-S.jpg`} alt="" loading="lazy" width={44} height={66} />
                      ) : (
                        <div className="cover" />
                      )}
                      <div>
                        <b>{d.title}</b>
                        <span>
                          {(d.author_name || []).slice(0, 2).join(", ") || "Unknown author"}
                          {d.first_publish_year ? ` · ${d.first_publish_year}` : ""}
                          {d.ebook_access === "public" ? " · free to read on Open Library" : d.ebook_access === "borrowable" ? " · borrowable" : ""}
                        </span>
                      </div>
                    </a>
                  ))}
                </div>
              ) : (
                <p className="muted">Open Library has nothing for that either.</p>
              )
            ) : (
              <>
                <button type="button" className="btn" onClick={searchOpenLibrary} disabled={olLoading}>
                  {olLoading ? "Searching…" : `Search Open Library for “${q.trim()}”`}
                </button>
                <p className="ol-note">Opens results from openlibrary.org (Internet Archive). Links leave this site.</p>
              </>
            )}
          </section>
        </>
      )}
    </>
  );
}
