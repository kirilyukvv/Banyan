import { loadNav } from "./load";
import { DocsIndex } from "@/components/docs/DocsIndex";

export default function DocsPage() {
  const nav = loadNav();
  return <DocsIndex user={nav.user} dev={nav.dev} />;
}
