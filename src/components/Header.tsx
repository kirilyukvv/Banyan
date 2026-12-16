"use client";

import { Logo } from "./Logo";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useT } from "@/lib/i18n";

/**
 * The app bar. Its view tabs belong to the `Tabs` that wraps the workspace.
 * `title` sits beside the app name and `actions` at the far end.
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
    <header className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 border-b bg-card px-4 py-2 text-card-foreground sm:grid-cols-[1fr_auto_1fr]">
      <div className="flex min-w-0 items-center gap-1.5">
        <Logo className="size-6 shrink-0 text-primary" />
        <span className="font-heading text-lg font-semibold tracking-tight">
          {t.appName}
        </span>
        {title}
      </div>
      {/* The tabs sit in the middle of the bar; on a phone they take a full
          row of their own under it. */}
      <TabsList
        aria-label={t.view}
        className="order-last col-span-full w-full sm:order-none sm:col-span-1 sm:w-fit"
      >
        <TabsTrigger value="timeline" className="px-1.5 sm:px-3">
          {t.timeline}
        </TabsTrigger>
        <TabsTrigger value="people" className="px-1.5 sm:px-3">
          {t.people}
        </TabsTrigger>
        <TabsTrigger value="map" className="px-1.5 sm:px-3">
          {t.map}
        </TabsTrigger>
        <TabsTrigger value="birthdays" className="px-1.5 sm:px-3">
          {t.birthdays}
        </TabsTrigger>
      </TabsList>
      <div className="flex items-center justify-end gap-1">{actions}</div>
    </header>
  );
}
