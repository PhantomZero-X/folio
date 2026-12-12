import { notFound } from "next/navigation";
import { Listing, listMeta } from "@/components/Listing";
import { categories, getCategory } from "@/lib/library";

export const dynamicParams = false;
export const generateStaticParams = () => categories().map((c) => ({ slug: c.slug }));

const desc = (name: string, n: number) => `${n} free ${name.toLowerCase()} books to read online, most popular first. Public domain classics, no sign-up.`;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const c = getCategory((await params).slug);
  if (!c) return {};
  return listMeta(`${c.name} books`, desc(c.name, c.books.length), `/subject/${c.slug}/`, 1);
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const c = getCategory((await params).slug);
  if (!c) notFound();
  return (
    <Listing
      title={c.name}
      intro={desc(c.name, c.books.length)}
      list={c.books}
      base={`/subject/${c.slug}/`}
      page={1}
      crumbs={[{ name: "Home", path: "/" }, { name: "Subjects", path: "/subjects/" }, { name: c.name, path: `/subject/${c.slug}/` }]}
    />
  );
}
