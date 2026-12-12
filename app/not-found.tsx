import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <div className="nf">
      <h1>404</h1>
      <p className="muted">This page has gone missing, like the last chapter of an unfinished novel.</p>
      <p style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 24 }}>
        <Link className="btn primary" href="/">
          Go home
        </Link>
        <Link className="btn" href="/search/">
          Search books
        </Link>
      </p>
    </div>
  );
}
