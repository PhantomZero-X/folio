import { abs, siteUrl, SITE_NAME } from "./site";
import { describe, type Book } from "./library";

export function breadcrumbLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: abs(it.path) })),
  };
}

export function itemListLd(name: string, path: string, list: Book[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    url: abs(path),
    numberOfItems: list.length,
    itemListElement: list.slice(0, 30).map((b, i) => ({ "@type": "ListItem", position: i + 1, url: abs(`/book/${b.id}`), name: b.title })),
  };
}

export function bookLd(b: Book) {
  return {
    "@context": "https://schema.org",
    "@type": "Book",
    "@id": abs(`/book/${b.id}`),
    name: b.title,
    url: abs(`/book/${b.id}`),
    author: b.authors.length ? b.authors.map((a) => ({ "@type": "Person", name: a.name })) : undefined,
    description: describe(b, 300),
    inLanguage: "en",
    isAccessibleForFree: true,
    image: b.cover ? `${siteUrl()}/covers/${b.id}.jpg` : undefined,
    genre: b.categories.length ? b.categories : undefined,
    keywords: b.subjects.slice(0, 8).join(", ") || undefined,
    wordCount: b.words,
    license: "https://creativecommons.org/publicdomain/mark/1.0/",
    publisher: { "@type": "Organization", name: SITE_NAME, url: abs("/") },
    potentialAction: { "@type": "ReadAction", target: abs(`/read/${b.id}/1`) },
    hasPart: b.chapters.slice(0, 200).map((c, i) => ({ "@type": "Chapter", position: i + 1, name: c.t, url: abs(`/read/${b.id}/${i + 1}`) })),
    accessMode: "textual",
    bookFormat: "https://schema.org/EBook",
    abstract: b.summary || undefined,
  };
}
