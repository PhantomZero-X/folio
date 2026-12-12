import type { Metadata } from "next";
import Link from "next/link";
import { books, library } from "@/lib/library";
import { abs, OG_IMAGE, REPO_URL, SITE_NAME } from "@/lib/site";

const DESC = `What ${SITE_NAME} is, where the books come from, and how your reading data is handled.`;
export const metadata: Metadata = {
  title: "About & sources",
  description: DESC,
  alternates: { canonical: abs("/about/") },
  openGraph: { title: "About & sources", description: DESC, url: abs("/about/"), images: [OG_IMAGE] },
};

export default function Page() {
  const updated = new Date(library().generatedAt).toISOString().slice(0, 10);
  return (
    <div className="prose">
      <div className="page-head">
        <h1>About {SITE_NAME}</h1>
      </div>
      <p>
        {SITE_NAME} is a free, open-source reading room for {books().length.toLocaleString("en-US")} of the most-read public
        domain books in English. There are no accounts, ads or trackers, and the whole site is static files.
      </p>
      <h2>Where the books come from</h2>
      <p>
        Texts and catalog data come from <a href="https://www.gutenberg.org/" rel="noopener">Project Gutenberg</a>, the
        volunteer library of free eBooks. We pick the most-downloaded English titles from its public catalog feed, fetch each
        book&apos;s HTML edition once at build time, and remove the Project Gutenberg license header and footer as their{" "}
        <a href="https://www.gutenberg.org/policy/license.html" rel="noopener">license page</a> describes for redistributed
        public domain texts. {SITE_NAME} is not affiliated with or endorsed by Project Gutenberg. If you enjoy these books,
        consider <a href="https://www.gutenberg.org/donate/" rel="noopener">donating to them</a>.
      </p>
      <p>
        Only works in the public domain in the United States are included. Copyright terms differ by country, so if you are
        outside the US please check your local laws before downloading or sharing.
      </p>
      <h2>Your data</h2>
      <p>
        Reading progress, bookmarks, your shelf and reader settings are kept in your browser&apos;s local storage. Nothing is
        sent to a server. Clearing site data erases them; use “Download a backup” on <Link href="/shelf/">My shelf</Link> to
        keep a copy. The optional “Find more” search sends your query to openlibrary.org only when you press the button.
      </p>
      <h2>Updates</h2>
      <p>
        The library is rebuilt automatically every week. Last built {updated}. Source code:{" "}
        <a href={REPO_URL} rel="noopener">
          {REPO_URL.replace("https://", "")}
        </a>
        .
      </p>
    </div>
  );
}
