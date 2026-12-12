import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/Books";
import { categories } from "@/lib/library";
import { breadcrumbLd } from "@/lib/seo";
import { abs, OG_IMAGE } from "@/lib/site";

const DESC = "Browse free classic books by subject: novels, mystery, science fiction, philosophy, poetry, history and more.";
export const metadata: Metadata = {
  title: "Subjects",
  description: DESC,
  alternates: { canonical: abs("/subjects/") },
  openGraph: { title: "Subjects", description: DESC, url: abs("/subjects/"), images: [OG_IMAGE] },
};

export default function Page() {
  const cats = categories();
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: "Home", path: "/" }, { name: "Subjects", path: "/subjects/" }])} />
      <div className="page-head">
        <h1>Subjects</h1>
        <p>{DESC}</p>
      </div>
      <div className="tiles">
        {cats.map((c) => (
          <Link key={c.slug} href={`/subject/${c.slug}/`} className="tile">
            <b>{c.name}</b>
            <span>{c.books.length}</span>
          </Link>
        ))}
      </div>
    </>
  );
}
