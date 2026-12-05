"use client";

import { useMemo, useState } from "react";
import { Header } from "./Header";
import { PeopleList } from "./PeopleList";
import { PersonPanel } from "./PersonPanel";
import { TimelineChart } from "./TimelineChart";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { useHydrated, useLocale, useMediaQuery, useT } from "@/lib/i18n";
import { buildRelations, layoutTimeline } from "@/lib/layout";
import { sampleTree } from "@/lib/sample-data";

type ViewId = "timeline" | "people";

function Workspace() {
  const t = useT();
  const locale = useLocale();
  const wide = useMediaQuery("(min-width: 768px)");
  // Phones open on the list; larger screens open on the timeline.
  const [chosenView, setChosenView] = useState<ViewId | null>(null);
  const view = chosenView ?? (wide ? "timeline" : "people");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const tree = useMemo(() => sampleTree(locale), [locale]);
  const relations = useMemo(() => buildRelations(tree), [tree]);
  const layout = useMemo(
    () => layoutTimeline(tree, new Date().getFullYear()),
    [tree],
  );
  const people = useMemo(
    () => new Map(tree.people.map((p) => [p.id, p])),
    [tree],
  );
  const selected = selectedId ? layout.byId.get(selectedId) : undefined;

  return (
    <Tabs
      value={view}
      onValueChange={(next: ViewId) => setChosenView(next)}
      className="min-h-0 flex-1 gap-0"
    >
      <Header />
      <p className="border-b bg-muted/50 px-4 py-1.5 text-xs text-muted-foreground">
        {t.sampleNotice}
      </p>
      <main className="flex min-h-0 flex-1 flex-col md:flex-row">
        <TabsContent value="timeline" className="flex min-h-0 min-w-0">
          <TimelineChart
            layout={layout}
            relations={relations}
            partnerships={tree.partnerships}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        </TabsContent>
        <TabsContent value="people" className="flex min-h-0 min-w-0">
          <PeopleList
            people={tree.people}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        </TabsContent>
        {selected && (
          <PersonPanel
            row={selected}
            people={people}
            relations={relations}
            onSelect={setSelectedId}
            onClose={() => setSelectedId(null)}
          />
        )}
      </main>
    </Tabs>
  );
}

export function TreeWorkspace() {
  const hydrated = useHydrated();
  // The workspace depends on the browser (language, screen size, today's date),
  // so it renders only once the page is live.
  if (!hydrated) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
        Banyan
      </div>
    );
  }
  return <Workspace />;
}
