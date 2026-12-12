import { notFound } from "next/navigation";
import { Listing, listMeta, pageParams } from "@/components/Listing";
import { books, pageCount } from "@/lib/library";
import { PER_PAGE } from "@/lib/site";

const TITLE = "All books";
const DESC = "Every book in the library, most read first. Classic novels, plays, poetry, philosophy and history, all free to read online.";
export const dynamicParams = false;
export function generateStaticParams() {
  const out = pageParams(books().length);
  // Next's static export needs at least one entry per dynamic route (renders a 404 if unused).
  return out.length ? out : [{ n: "2" }];
}

export async function generateMetadata({ params }: { params: Promise<{ n: string }> }) {
  return listMeta(TITLE, DESC, "/books/", Number((await params).n));
}

export default async function Page({ params }: { params: Promise<{ n: string }> }) {
  const n = Number((await params).n);
  if (!(n >= 2 && n <= pageCount(books().length, PER_PAGE))) notFound();
  return <Listing title={TITLE} intro={DESC} list={books()} base="/books/" page={n} crumbs={[{ name: "Home", path: "/" }, { name: TITLE, path: "/books/" }]} />;
}
