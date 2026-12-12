import { notFound } from "next/navigation";
import { Listing, listMeta, pageParams } from "@/components/Listing";
import { categories, getCategory, pageCount } from "@/lib/library";
import { PER_PAGE } from "@/lib/site";

export const dynamicParams = false;
export function generateStaticParams() {
  const out = categories().flatMap((c) => pageParams(c.books.length).map((p) => ({ slug: c.slug, n: p.n })));
  // Next's static export needs at least one entry per dynamic route.
  return out.length ? out : [{ slug: "_", n: "2" }];
}

const desc = (name: string, n: number) => `${n} free ${name.toLowerCase()} books to read online, most popular first. Public domain classics, no sign-up.`;

export async function generateMetadata({ params }: { params: Promise<{ slug: string; n: string }> }) {
  const p = await params;
  const c = getCategory(p.slug);
  if (!c) return {};
  return listMeta(`${c.name} books`, desc(c.name, c.books.length), `/subject/${c.slug}/`, Number(p.n));
}

export default async function Page({ params }: { params: Promise<{ slug: string; n: string }> }) {
  const p = await params;
  const c = getCategory(p.slug);
  const n = Number(p.n);
  if (!c || !(n >= 2 && n <= pageCount(c.books.length, PER_PAGE))) notFound();
  return (
    <Listing
      title={c.name}
      intro={desc(c.name, c.books.length)}
      list={c.books}
      base={`/subject/${c.slug}/`}
      page={n}
      crumbs={[{ name: "Home", path: "/" }, { name: "Subjects", path: "/subjects/" }, { name: c.name, path: `/subject/${c.slug}/` }]}
    />
  );
}
