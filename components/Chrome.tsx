import Link from "next/link";
import { BASE_PATH, REPO_URL, SITE_NAME } from "@/lib/site";

export function Logo() {
  return (
    <span className="logo-mark" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="18" height="18">
        <path d="M4 5.5C4 4.7 4.7 4 5.5 4H11v16H5.5c-.8 0-1.5-.7-1.5-1.5v-13Z" fill="currentColor" opacity=".55" />
        <path d="M13 4h5.5c.8 0 1.5.7 1.5 1.5v13c0 .8-.7 1.5-1.5 1.5H13V4Z" fill="currentColor" />
      </svg>
    </span>
  );
}

const NAV = [
  { href: "/books/", label: "Browse" },
  { href: "/subjects/", label: "Subjects" },
  { href: "/authors/", label: "Authors" },
  { href: "/shelf/", label: "My shelf" },
];

export function Header() {
  return (
    <header className="header">
      <div className="header-in">
        <Link href="/" className="brand" aria-label={`${SITE_NAME} home`}>
          <Logo />
          <span>{SITE_NAME}</span>
        </Link>
        <nav className="nav" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href}>
              {n.label}
            </Link>
          ))}
        </nav>
        <form className="hsearch" action={`${BASE_PATH}/search/`} method="get" role="search">
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <input name="q" type="search" placeholder="Search books" aria-label="Search books" autoComplete="off" />
        </form>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-in">
        <div>
          <Link href="/" className="brand small">
            <Logo />
            <span>{SITE_NAME}</span>
          </Link>
          <p className="muted">Free public-domain classics. No accounts, no ads, no tracking. Your shelf and progress stay in this browser.</p>
        </div>
        <nav className="footer-nav" aria-label="Footer">
          <Link href="/books/">All books</Link>
          <Link href="/subjects/">Subjects</Link>
          <Link href="/authors/">Authors</Link>
          <Link href="/search/">Search</Link>
          <Link href="/shelf/">My shelf</Link>
          <Link href="/about/">About &amp; sources</Link>
          <a href={REPO_URL} rel="noopener">
            Source code
          </a>
        </nav>
      </div>
    </footer>
  );
}
