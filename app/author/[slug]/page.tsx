import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookGrid, JsonLd } from "@/components/Books";
import { authors, getAuthor, lifespan } from "@/lib/library";
import { breadcrumbLd, itemListLd } from "@/lib/seo";
import { abs, OG_IMAGE } from "@/lib/site";

export const dynamicParams = false;
export const generateStaticParams = () => authors().map((a) => ({ slug: a.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const a = getAuthor((await params).slug);
  if (!a) return {};
  const titles = a.books.slice(0, 3).map((b) => b.title.split(/[:;]/)[0]).join(", ");
  const description = `Read ${a.name}${lifespan(a) ? ` (${lifespan(a)})` : ""} free online: ${titles}${a.books.length > 3 ? " and more" : ""}. Public domain, no sign-up.`;
  return {
    title: `${a.name}: free books`,
    description,
    alternates: { canonical: abs(`/author/${a.slug}/`) },
    openGraph: { title: `${a.name}: free books`, description, url: abs(`/author/${a.slug}/`), images: [OG_IMAGE] },
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const a = getAuthor((await params).slug);
  if (!a) notFound();
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: "Home", path: "/" }, { name: "Authors", path: "/authors/" }, { name: a.name, path: `/author/${a.slug}/` }])} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Person", name: a.name, birthDate: a.birth ? String(a.birth) : undefined, deathDate: a.death ? String(a.death) : undefined, url: abs(`/author/${a.slug}/`) }} />
      <JsonLd data={itemListLd(`Books by ${a.name}`, `/author/${a.slug}/`, a.books)} />
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link> / <Link href="/authors/">Authors</Link> /
      </nav>
      <div className="page-head">
        <h1>{a.name}</h1>
        <p>
          {lifespan(a) ? `${lifespan(a)} · ` : ""}
          {a.books.length} book{a.books.length === 1 ? "" : "s"} in the library
        </p>
      </div>
      <BookGrid books={a.books} eagerCount={6} />
    </>
  );
}
