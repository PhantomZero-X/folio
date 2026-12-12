import type { Metadata } from "next";
import { ShelfView } from "@/components/Client";
import { abs } from "@/lib/site";

export const metadata: Metadata = {
  title: "My shelf",
  description: "Books you're reading, saved books and bookmarks. Stored privately in your browser.",
  alternates: { canonical: abs("/shelf/") },
  robots: { index: false, follow: true },
};

export default function Page() {
  return (
    <>
      <div className="page-head">
        <h1>My shelf</h1>
        <p>Your reading progress, saved books and bookmarks.</p>
      </div>
      <ShelfView />
    </>
  );
}
