import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookCard, Cover, JsonLd } from "@/components/Books";
import { BookActions, TocMarker } from "@/components/Client";
import { authorLine, books, categorySlug, categoryName, describe, getBook, lifespan, readingTime, type Book } from "@/lib/library";
import { bookLd, breadcrumbLd } from "@/lib/seo";
import { abs, asset, OG_IMAGE, siteUrl } from "@/lib/site";

export const dynamicParams = false;
export const generateStaticParams = () => books().map((b) => ({ id: String(b.id) }));

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const b = getBook((await params).id);
  if (!b) return {};
  const title = `${b.title.split(/;/)[0]} by ${authorLine(b)}`;
  const description = `Read ${b.title.split(/[:;]/)[0]} free online. ${describe(b, 120)}`;
  const image = b.cover ? { url: `${siteUrl()}/covers/${b.id}.jpg`, width: 200, height: 300 } : OG_IMAGE;
  return {
    title,
    description,
    alternates: { canonical: abs(`/book/${b.id}/`) },
    openGraph: { type: "book", title, description, url: abs(`/book/${b.id}/`), images: [image], authors: b.authors.map((a) => a.name) },
    twitter: { card: b.cover ? "summary" : "summary_large_image", title, description, images: [image.url] },
  };
}

function related(b: Book): Book[] {
  const byAuthor = books().filter((x) => x.id !== b.id && x.authors.some((a) => b.authors.some((y) => y.slug === a.slug)));
  const cats = new Set(b.categories);
  const bySubject = books().filter((x) => x.id !== b.id && !byAuthor.includes(x) && x.categories.some((c) => cats.has(c)));
  return [...byAuthor.slice(0, 6), ...bySubject].slice(0, 12);
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const b = getBook((await params).id);
  if (!b) notFound();
  const more = related(b);
  const gb = `https://www.gutenberg.org/ebooks/${b.id}`;
  return (
    <>
      <JsonLd data={bookLd(b)} />
      <JsonLd data={breadcrumbLd([{ name: "Home", path: "/" }, { name: "Books", path: "/books/" }, { name: b.title, path: `/book/${b.id}/` }])} />
      <TocMarker id={b.id} />
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link> / <Link href="/books/">Books</Link> /
        {b.categories[0] ? (
          <>
            {" "}
            <Link href={`/subject/${categorySlug(b.categories[0])}/`}>{categoryName(b.categories[0])}</Link> /
          </>
        ) : null}
      </nav>
      <div className="book">
        <aside className="book-side">
          <Cover book={b} eager size="lg" />
          <BookActions id={b.id} title={b.title} author={authorLine(b)} cover={b.cover} total={b.chapters.length} />
        </aside>
        <div>
          <h1>{b.title}</h1>
          <p className="by">
            by{" "}
            {b.authors.length
              ? b.authors.map((a, i) => (
                  <span key={a.slug}>
                    {i ? ", " : ""}
                    <Link href={`/author/${a.slug}/`}>{a.name}</Link>
                    {lifespan(a) ? <span className="muted"> ({lifespan(a)})</span> : null}
                  </span>
                ))
              : "Anonymous"}
          </p>
          <div className="facts">
            <span>
              <b>{b.chapters.length}</b> chapters
            </span>
            <span>
              <b>{b.words.toLocaleString("en-US")}</b> words
            </span>
            <span>
              about <b>{readingTime(b.words)}</b> to read
            </span>
            {b.readingEase ? <span>{b.readingEase.replace(/^Reading ease score: [\d.]+\s*/, "").replace(/^\((.*?)\)\.?\s*/, "$1. ")}</span> : null}
          </div>
          {b.summary ? <p className="summary">{b.summary}</p> : b.excerpt ? <p className="summary">“{b.excerpt}…”</p> : null}
          {b.categories.length ? (
            <div className="chips" style={{ marginTop: 18 }}>
              {b.categories.map((c) => (
                <Link key={c} href={`/subject/${categorySlug(c)}/`} className="chip">
                  {categoryName(c)}
                </Link>
              ))}
            </div>
          ) : null}

          <section className="section" id="contents">
            <div className="section-head">
              <h2>Contents</h2>
            </div>
            <ol className="toc">
              {b.chapters.map((c, i) => (
                <li key={i}>
                  <a href={asset(`/read/${b.id}/${i + 1}/`)} data-n={i + 1}>
                    <span className="n">{i + 1}</span>
                    <span className="t">{c.t}</span>
                    <span className="m">{readingTime(c.w)}</span>
                  </a>
                </li>
              ))}
            </ol>
          </section>

          {b.subjects.length ? (
            <section className="section">
              <div className="section-head">
                <h2>Subjects</h2>
              </div>
              <div className="subjects-list">
                {b.subjects.map((s) => (
                  <span key={s}>{s}</span>
                ))}
              </div>
            </section>
          ) : null}

          <div className="colophon" id="colophon">
            <strong>About this edition.</strong> This text is in the public domain in the United States. It was prepared from the
            free eBook #{b.id} transcribed by volunteers at <a href={gb} rel="noopener">Project Gutenberg</a>, with their license
            and trademark boilerplate removed and the text split into chapters for reading on the web; illustrations are omitted.
            {b.summary ? " The summary above was generated automatically by the source catalog." : ""} If you live outside the
            United States, check your local copyright laws before downloading or sharing.
            <div className="dl">
              <a className="btn" href={`${gb}.epub3.images`} rel="noopener nofollow">
                EPUB
              </a>
              <a className="btn" href={`${gb}.kf8.images`} rel="noopener nofollow">
                Kindle
              </a>
              <a className="btn" href={`${gb}.txt.utf-8`} rel="noopener nofollow">
                Plain text
              </a>
              <a className="btn" href={gb} rel="noopener">
                All formats
              </a>
            </div>
          </div>
        </div>
      </div>

      {more.length ? (
        <section className="section">
          <div className="section-head">
            <h2>You might also like</h2>
          </div>
          <div className="grid row">
            {more.map((x) => (
              <BookCard key={x.id} book={x} />
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
