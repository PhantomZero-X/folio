import type { Metadata } from "next";
import Link from "next/link";
import { BookGrid, JsonLd, Pagination } from "@/components/Books";
import { pageCount, type Book } from "@/lib/library";
import { breadcrumbLd, itemListLd } from "@/lib/seo";
import { abs, OG_IMAGE, PER_PAGE } from "@/lib/site";

export function listMeta(title: string, description: string, base: string, page: number): Metadata {
  const path = page > 1 ? `${base}page/${page}/` : base;
  const t = page > 1 ? `${title} (page ${page})` : title;
  return {
    title: t,
    description,
    alternates: { canonical: abs(path) },
    openGraph: { title: t, description, url: abs(path), images: [OG_IMAGE] },
  };
}

export function pageParams(total: number) {
  const out = Array.from({ length: Math.max(0, pageCount(total, PER_PAGE) - 1) }, (_, i) => ({ n: String(i + 2) }));
  return out;
}

export function Listing({
  title,
  intro,
  list,
  base,
  page,
  crumbs,
  children,
}: {
  title: string;
  intro?: React.ReactNode;
  list: Book[];
  base: string;
  page: number;
  crumbs: { name: string; path: string }[];
  children?: React.ReactNode;
}) {
  const pages = pageCount(list.length, PER_PAGE);
  const slice = list.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  return (
    <>
      <JsonLd data={breadcrumbLd(crumbs)} />
      <JsonLd data={itemListLd(title, page > 1 ? `${base}page/${page}/` : base, slice)} />
      <nav className="crumbs" aria-label="Breadcrumb">
        {crumbs.slice(0, -1).map((c) => (
          <span key={c.path}>
            <Link href={c.path}>{c.name}</Link> /
          </span>
        ))}
      </nav>
      <div className="page-head">
        <h1>{title}</h1>
        {intro ? <p>{intro}</p> : null}
        {pages > 1 ? (
          <p className="muted" style={{ fontSize: 14 }}>
            Page {page} of {pages} · {list.length.toLocaleString("en-US")} books
          </p>
        ) : null}
      </div>
      {children}
      <BookGrid books={slice} eagerCount={6} />
      <Pagination base={base} page={page} pages={pages} />
    </>
  );
}
