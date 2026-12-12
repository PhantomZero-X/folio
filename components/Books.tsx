import Link from "next/link";
import { asset } from "@/lib/site";
import { authorLine, type Book } from "@/lib/library";

/** Deterministic hue from the id, for covers we don't have. */
const hue = (id: number) => (id * 47) % 360;

export function Cover({ book, eager = false, size = "md" }: { book: Book; eager?: boolean; size?: "md" | "lg" }) {
  if (book.cover) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        className={`cover cover-${size}`}
        src={asset(`/covers/${book.id}.jpg`)}
        alt={`Cover of ${book.title}`}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        width={size === "lg" ? 300 : 200}
        height={size === "lg" ? 450 : 300}
      />
    );
  }
  return (
    <div className={`cover cover-${size} cover-gen`} style={{ ["--h" as string]: hue(book.id) }} aria-hidden="true">
      <span className="cg-title">{book.title.split(/[:;]/)[0]}</span>
      <span className="cg-author">{authorLine(book)}</span>
    </div>
  );
}

export function BookCard({ book, eager }: { book: Book; eager?: boolean }) {
  return (
    <Link href={`/book/${book.id}/`} className="card" data-book={book.id}>
      <Cover book={book} eager={eager} />
      <span className="card-title">{book.title.split(/[;]/)[0]}</span>
      <span className="card-author">{authorLine(book)}</span>
    </Link>
  );
}

export function BookGrid({ books, eagerCount = 0 }: { books: Book[]; eagerCount?: number }) {
  return (
    <div className="grid">
      {books.map((b, i) => (
        <BookCard key={b.id} book={b} eager={i < eagerCount} />
      ))}
    </div>
  );
}

export function Pagination({ base, page, pages }: { base: string; page: number; pages: number }) {
  if (pages <= 1) return null;
  const href = (p: number) => (p === 1 ? base : `${base}page/${p}/`);
  const nums: (number | "…")[] = [];
  for (let p = 1; p <= pages; p++) {
    if (p === 1 || p === pages || Math.abs(p - page) <= 1) nums.push(p);
    else if (nums[nums.length - 1] !== "…") nums.push("…");
  }
  return (
    <nav className="pager" aria-label="Pagination">
      {page > 1 ? (
        <Link href={href(page - 1)} rel="prev" className="pg">
          ← Prev
        </Link>
      ) : (
        <span className="pg disabled">← Prev</span>
      )}
      {nums.map((n, i) =>
        n === "…" ? (
          <span key={`e${i}`} className="pg gap">
            …
          </span>
        ) : (
          <Link key={n} href={href(n)} className={`pg${n === page ? " on" : ""}`} aria-current={n === page ? "page" : undefined}>
            {n}
          </Link>
        ),
      )}
      {page < pages ? (
        <Link href={href(page + 1)} rel="next" className="pg">
          Next →
        </Link>
      ) : (
        <span className="pg disabled">Next →</span>
      )}
    </nav>
  );
}

export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
