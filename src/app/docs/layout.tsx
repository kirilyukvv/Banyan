import type { Metadata } from "next";
import type { ReactNode } from "react";
import { loadNav } from "./load";
import { DocsShell } from "@/components/docs/DocsShell";

export const metadata: Metadata = {
  title: "Documentation · Banyan",
  description:
    "How Banyan works, for the people who use it and for those who build it.",
};

/** The documentation: static pages built from the Markdown in the repository. */
export default function DocsLayout({ children }: { children: ReactNode }) {
  const nav = loadNav();
  return (
    <DocsShell user={nav.user} dev={nav.dev}>
      {children}
    </DocsShell>
  );
}
