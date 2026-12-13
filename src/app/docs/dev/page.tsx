import { loadDevPage } from "../load";
import { DocView } from "@/components/docs/DocView";

/** The developer part opens on its overview. */
export default function DevDocsIndex() {
  return <DocView docs={{ en: loadDevPage("overview") }} />;
}
