import { Listing, listMeta } from "@/components/Listing";
import { books } from "@/lib/library";

const TITLE = "All books";
const DESC = "Every book in the library, most read first. Classic novels, plays, poetry, philosophy and history, all free to read online.";
export const metadata = listMeta(TITLE, DESC, "/books/", 1);

export default function Page() {
  return <Listing title={TITLE} intro={DESC} list={books()} base="/books/" page={1} crumbs={[{ name: "Home", path: "/" }, { name: TITLE, path: "/books/" }]} />;
}
