import { ArrowLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ThemeMenu } from "@/components/ThemeMenu";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ComponentGallery } from "./components";
import { Reliability } from "./reliability";
import { Colors, Radius, TimelineMarks, Typography } from "./tokens";

export const metadata: Metadata = {
  title: "Design system · Banyan",
  description: "The tokens and components Banyan's interface is built from.",
  robots: { index: false },
};

const sections = [
  { id: "colors", label: "Colors" },
  { id: "typography", label: "Typography" },
  { id: "radius", label: "Radius" },
  { id: "timeline", label: "Timeline" },
  { id: "reliability", label: "Reliability" },
  { id: "components", label: "Components" },
];

/**
 * A live reference for the design system: every token and every component in
 * `src/components/ui`, drawn with the real code in the current theme.
 * DESIGN.md holds the rules; this page shows the result.
 */
export default function DesignSystemPage() {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-5xl flex-col gap-12 px-4 py-6 sm:px-6">
        <header className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            {/* Navigation is a real link that borrows the button's look. */}
            <Link
              href="/"
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "-ml-2.5",
              )}
            >
              <ArrowLeftIcon data-icon="inline-start" />
              Banyan
            </Link>
            <ThemeMenu />
          </div>
          <div>
            <h1 className="font-heading text-2xl font-semibold tracking-tight">
              Design system
            </h1>
            <p className="mt-1 max-w-prose text-sm text-muted-foreground">
              The tokens and components Banyan is built from. Everything here
              is the real code in the current theme, so switch between light
              and dark to check both.
            </p>
          </div>
          <nav aria-label="Sections" className="flex flex-wrap gap-1">
            {sections.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                {s.label}
              </a>
            ))}
          </nav>
        </header>

        <Colors />
        <Typography />
        <Radius />
        <TimelineMarks />
        <Reliability />
        <ComponentGallery />
      </div>
    </div>
  );
}
