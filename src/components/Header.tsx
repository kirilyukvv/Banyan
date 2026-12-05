"use client";

import { Logo } from "./Logo";
import { Preferences } from "./Preferences";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useT } from "@/lib/i18n";

/**
 * The app bar. Its view tabs belong to the `Tabs` that wraps the workspace.
 * `title` sits beside the app name and `actions` before the preferences.
 */
export function Header({
  title,
  actions,
}: {
  title?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const t = useT();
  return (
    <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b bg-card px-4 py-2 text-card-foreground">
      <div className="flex min-w-0 items-center gap-1.5">
        <Logo className="size-6 shrink-0 text-primary" />
        <span className="font-heading text-lg font-semibold tracking-tight">
          {t.appName}
        </span>
        {title}
      </div>
      {/* On a phone the tabs take a full row of their own under the bar. */}
      <TabsList
        aria-label={t.view}
        className="order-last w-full sm:order-none sm:w-fit"
      >
        <TabsTrigger value="timeline" className="px-3">
          {t.timeline}
        </TabsTrigger>
        <TabsTrigger value="people" className="px-3">
          {t.people}
        </TabsTrigger>
        <TabsTrigger value="map" className="px-3">
          {t.map}
        </TabsTrigger>
      </TabsList>
      <div className="ml-auto flex items-center gap-1">
        {actions}
        <Preferences />
      </div>
    </header>
  );
}
