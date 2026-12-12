import Link from "next/link";
import { BookCard, BookGrid, JsonLd } from "@/components/Books";
import { ContinueReading } from "@/components/Client";
import { authors, books, categories, recentlyAdded } from "@/lib/library";
import { abs, BASE_PATH, SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

export default function Home() {
  const all = books();
  const words = all.reduce((s, b) => s + b.words, 0);
  const chapters = all.reduce((s, b) => s + b.chapters.length, 0);
  const cats = categories().slice(0, 16);
  const topAuthors = authors().slice(0, 12);
  const pick = (name: string) => categories().find((c) => c.name === name)?.books.slice(0, 12) || [];
  const shelves = [
    { name: "Crime, Thrillers and Mystery", label: "Mystery & crime" },
    { name: "Science-Fiction & Fantasy", label: "Science fiction & fantasy" },
    { name: "Philosophy & Ethics", label: "Philosophy" },
  ]
    .map((s) => ({ ...s, books: pick(s.name), slug: categories().find((c) => c.name === s.name)?.slug }))
    .filter((s) => s.books.length >= 4);

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: SITE_NAME,
          url: abs("/"),
          description: SITE_DESCRIPTION,
          potentialAction: { "@type": "SearchAction", target: `${abs("/search")}?q={query}`, "query-input": "required name=query" },
        }}
      />
      <section className="hero">
        <span className="eyebrow">
          <b>{all.length.toLocaleString("en-US")}</b> classics · free forever
        </span>
        <h1>
          Great books, <em>free</em> to read.
        </h1>
        <p>The world&apos;s most-loved public domain books in a clean, fast reader. No sign-up, no ads. Your place is saved as you read.</p>
        <form className="bigsearch" action={`${BASE_PATH}/search/`} method="get" role="search">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <input name="q" type="search" placeholder="Search Austen, Dracula, philosophy…" aria-label="Search books" />
        </form>
        <div className="stats">
          <span>
            <b>{all.length.toLocaleString("en-US")}</b> books
          </span>
          <span>
            <b>{chapters.toLocaleString("en-US")}</b> chapters
          </span>
          <span>
            <b>{(words / 1e6).toFixed(1)}M</b> words
          </span>
          <span>
            <b>{authors().length.toLocaleString("en-US")}</b> authors
          </span>
        </div>
      </section>

      <ContinueReading />

      <section className="section">
        <div className="section-head">
          <h2>Most read</h2>
          <Link href="/books/">See all →</Link>
        </div>
        <BookGrid books={all.slice(0, 12)} eagerCount={6} />
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Browse by subject</h2>
          <Link href="/subjects/">All subjects →</Link>
        </div>
        <div className="chips">
          {cats.map((c) => (
            <Link key={c.slug} href={`/subject/${c.slug}/`} className="chip">
              {c.name} <small>{c.books.length}</small>
            </Link>
          ))}
        </div>
      </section>

      {shelves.map((s) => (
        <section className="section" key={s.name}>
          <div className="section-head">
            <h2>{s.label}</h2>
            <Link href={`/subject/${s.slug}/`}>More →</Link>
          </div>
          <div className="grid row">
            {s.books.map((b) => (
              <BookCard key={b.id} book={b} />
            ))}
          </div>
        </section>
      ))}

      <section className="section">
        <div className="section-head">
          <h2>Recently added to the public domain shelf</h2>
        </div>
        <BookGrid books={recentlyAdded(12)} />
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Popular authors</h2>
          <Link href="/authors/">All authors →</Link>
        </div>
        <div className="chips">
          {topAuthors.map((a) => (
            <Link key={a.slug} href={`/author/${a.slug}/`} className="chip">
              {a.name} <small>{a.books.length}</small>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}

