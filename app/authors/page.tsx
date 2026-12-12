import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/Books";
import { authors, lifespan } from "@/lib/library";
import { breadcrumbLd } from "@/lib/seo";
import { abs, OG_IMAGE } from "@/lib/site";

const DESC = "Every author in the library, from Austen and Dickens to Dostoyevsky and Shelley. Read their books free online.";
export const metadata: Metadata = {
  title: "Authors",
  description: DESC,
  alternates: { canonical: abs("/authors/") },
  openGraph: { title: "Authors", description: DESC, url: abs("/authors/"), images: [OG_IMAGE] },
};

export default function Page() {
  const list = authors();
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: "Home", path: "/" }, { name: "Authors", path: "/authors/" }])} />
      <div className="page-head">
        <h1>Authors</h1>
        <p>{DESC}</p>
        <p className="muted" style={{ fontSize: 14 }}>{list.length.toLocaleString("en-US")} authors, most read first</p>
      </div>
      <div className="alist">
        {list.map((a) => (
          <Link key={a.slug} href={`/author/${a.slug}/`} className="arow">
            <b>{a.name}</b>
            <span>
              {[lifespan(a), `${a.books.length} book${a.books.length === 1 ? "" : "s"}`].filter(Boolean).join(" · ")}
            </span>
          </Link>
        ))}
      </div>
    </>
  );
}
