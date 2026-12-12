import type { Metadata } from "next";
import { SearchView } from "@/components/Client";
import { abs } from "@/lib/site";

export const metadata: Metadata = {
  title: "Search",
  description: "Search the library by title, author or subject.",
  alternates: { canonical: abs("/search/") },
  robots: { index: false, follow: true },
};

export default function Page() {
  return (
    <>
      <div className="page-head">
        <h1>Search</h1>
      </div>
      <SearchView />
    </>
  );
}
